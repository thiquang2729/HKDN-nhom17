import { randomBytes, randomInt, randomUUID } from 'node:crypto';
import { SignJWT, jwtVerify } from 'jose';
import { Database, Queryable } from './database';
import { Settings } from './config';
import { hashPassword,verifyPassword,tokenHash,codeHash,equalHash,encrypt } from './crypto';
import { Problem } from './errors';
import { ensureAuthStorage, readBusinessUser } from './identity';
export class AuthService {
  private dummyHash:Promise<string>;
  constructor(public db:Database,public settings:Settings){this.dummyHash=hashPassword(randomBytes(32).toString('hex'));}
  async limit(scope:string,value:string,max:number,seconds:number){
    const key=scope+':'+tokenHash(value);
    const {rows}=await this.db.query(`INSERT INTO hkdn_auth.rate_limits(key,hits,expires_at) VALUES($1,1,now()+$2*interval '1 second')
      ON CONFLICT(key) DO UPDATE SET hits=CASE WHEN hkdn_auth.rate_limits.expires_at<=now() THEN 1 ELSE hkdn_auth.rate_limits.hits+1 END,
      expires_at=CASE WHEN hkdn_auth.rate_limits.expires_at<=now() THEN now()+$2*interval '1 second' ELSE hkdn_auth.rate_limits.expires_at END RETURNING hits,expires_at`,[key,seconds]);
    if(rows[0].hits>max)throw new Problem(429,'rate-limit-exceeded','Thao tác quá nhanh. Vui lòng chờ rồi thử lại.',Math.max(1,Math.ceil((new Date(rows[0].expires_at).getTime()-Date.now())/1000)));
  }
  async audit(tx:Queryable,action:string,userId?:string){await tx.query('INSERT INTO hkdn_auth.audit_events(id,action,user_id) VALUES($1,$2,$3)',[randomUUID(),action,userId||null]);}
  async register(input:{email:string;password:string;displayName:string;organizationName:string;facilityAddress:string},ip:string){
    await this.limit('register-ip',ip,10,600);await this.limit('send-email',input.email,1,60);
    const passwordHash=await hashPassword(input.password),context=randomBytes(32).toString('base64url');
    await this.db.transaction(async tx=>{
      // Always queue an ownership challenge, including for existing emails. Delivery status
      // must not reveal whether an account exists. Verification never overwrites a user.
      const id=randomUUID(),code=String(randomInt(0,1000000)).padStart(6,'0');
      await tx.query(`INSERT INTO hkdn_auth.challenges(id,context_hash,email,display_name,organization_name,facility_address,password_hash,code_hash,expires_at)
        VALUES($1,$2,$3,$4,$5,$6,$7,$8,now()+$9*interval '1 second')`,[id,tokenHash(context),input.email,input.displayName,input.organizationName,input.facilityAddress,passwordHash,codeHash(id,code,this.settings.OTP_SECRET),this.settings.OTP_TTL_SECONDS]);
      await this.queue(tx,id,code);await this.audit(tx,'registration.requested');
    });return context;
  }
  private async queue(tx:Queryable,id:string,code:string){await tx.query('INSERT INTO hkdn_auth.mail_jobs(id,challenge_id,encrypted_payload) VALUES($1,$2,$3)',[randomUUID(),id,encrypt({code},this.settings.MAIL_ENCRYPTION_KEY)]);}
  async resend(email:string,context:string,ip:string){
    await this.limit('send-ip',ip,20,600);await this.limit('send-email',email,1,60);await this.limit('send-hour',email,5,3600);
    await this.db.transaction(async tx=>{
      const {rows}=await tx.query(`SELECT * FROM hkdn_auth.challenges WHERE context_hash=$1 AND email=$2 AND consumed_at IS NULL
        AND created_at>now()-interval '24 hours' FOR UPDATE`,[tokenHash(context),email]);
      const c=rows[0];if(!c)return;
      let code:string;do{code=String(randomInt(0,1000000)).padStart(6,'0');}while(equalHash(c.code_hash,codeHash(c.id,code,this.settings.OTP_SECRET)));
      await tx.query(`UPDATE hkdn_auth.challenges SET code_hash=$2,attempts=0,expires_at=now()+$3*interval '1 second' WHERE id=$1`,[c.id,codeHash(c.id,code,this.settings.OTP_SECRET),this.settings.OTP_TTL_SECONDS]);
      await tx.query("UPDATE hkdn_auth.mail_jobs SET status='cancelled',encrypted_payload=NULL WHERE challenge_id=$1 AND status='queued'",[c.id]);
      await this.queue(tx,c.id,code);await this.audit(tx,'otp.resent');
    });
  }
  async verify(email:string,code:string,context:string,ip:string){
    await this.limit('verify-ip',ip,40,600);await this.limit('verify-email',email,10,600);
    const ok=await this.db.transaction(async tx=>{
      const {rows}=await tx.query('SELECT * FROM hkdn_auth.challenges WHERE context_hash=$1 AND email=$2 FOR UPDATE',[tokenHash(context),email]);
      const c=rows[0];if(!c||c.consumed_at||c.attempts>=5||new Date(c.expires_at).getTime()<=Date.now())return false;
      if(!equalHash(c.code_hash,codeHash(c.id,code,this.settings.OTP_SECRET))){await tx.query('UPDATE hkdn_auth.challenges SET attempts=attempts+1 WHERE id=$1',[c.id]);return false;}
      await tx.query(`INSERT INTO public.users(id,email,display_name,password_hash,status,email_verified_at)
        VALUES($1,$2,$3,$4,'active',now()) ON CONFLICT(email) DO UPDATE SET email_verified_at=COALESCE(public.users.email_verified_at,now())`,[randomUUID(),email,c.display_name,c.password_hash]);
      const business=(await tx.query('SELECT id,status FROM public.users WHERE email=$1 FOR SHARE',[email])).rows[0];
      const storageId=await ensureAuthStorage(tx,business.id);
      if(business.status==='active'){
        const tenantId=randomUUID();
        const landlord=(await tx.query("SELECT id FROM public.roles WHERE code='landlord'")).rows[0];
        if(!landlord)throw new Error('Vai trò Chủ nhà chưa được tạo trong database.');
        const organizationName=String(c.organization_name||`${c.display_name} - HKDN`).trim().slice(0,160);
        await tx.query(`INSERT INTO public.tenants(id,code,legal_name,display_name,status)
          VALUES($1,$2,$3,$3,'trial')`,[tenantId,`owner-${tenantId}`,organizationName]);
        await tx.query("SELECT set_config('app.current_tenant_id',$1,true)",[tenantId]);
        await tx.query(`INSERT INTO public.facilities(tenant_id,code,name,address)
          VALUES($1,'MAIN',$2,$3)`,[tenantId,organizationName,String(c.facility_address||'Địa chỉ chưa cập nhật').trim().slice(0,500)]);
        await tx.query(`INSERT INTO public.tenant_memberships(tenant_id,user_id,role_id,status)
          VALUES($1,$2,$3,'active')`,[tenantId,business.id,landlord.id]);
      }
      await tx.query("UPDATE hkdn_auth.challenges SET consumed_at=now(),password_hash='',code_hash='' WHERE id=$1",[c.id]);
      await this.audit(tx,'contact.verified',storageId);return true;
    });
    if(!ok)throw new Problem(422,'verification-failed','Mã không hợp lệ, đã hết hạn hoặc đã dùng. Hãy yêu cầu mã mới trong trình duyệt đã đăng ký.');
  }
  async delivery(context:string){
    const {rows}=await this.db.query(`SELECT j.status FROM hkdn_auth.mail_jobs j JOIN hkdn_auth.challenges c ON c.id=j.challenge_id
      WHERE c.context_hash=$1 ORDER BY j.created_at DESC LIMIT 1`,[tokenHash(context)]);
    return rows[0]?.status||'unavailable';
  }
  async login(email:string,password:string,ip:string){
    await this.limit('login-ip',ip,30,900);await this.limit('login-email',email,8,900);
    const family=randomUUID(),refresh=randomBytes(32).toString('base64url');
    const user=await this.db.transaction(async tx=>{
      const canonical=(await tx.query('SELECT * FROM public.users WHERE email=$1 FOR SHARE',[email])).rows[0];
      const valid=await verifyPassword(password,canonical?.password_hash||await this.dummyHash);
      if(!canonical||!valid||canonical.status!=='active'){await this.audit(tx,'session.denied');return null;}
      const storageId=await ensureAuthStorage(tx,canonical.id);
      await tx.query(`INSERT INTO hkdn_auth.sessions(id,family_id,user_id,token_hash,expires_at) VALUES($1,$2,$3,$4,now()+interval '30 days')`,[randomUUID(),family,storageId,tokenHash(refresh)]);
      await this.audit(tx,'session.created',storageId);return readBusinessUser(tx,canonical.id);
    });
    if(!user)throw new Problem(401,'invalid-credentials','Email hoặc mật khẩu chưa chính xác. Nếu vừa đăng ký, hãy xác minh email trước.');
    return {refresh,access:await this.sign(user.id,family),user};
  }
  private async sessionIdentity(tx:Queryable,storageId:string){
    return (await tx.query(`SELECT b.id,b.status FROM hkdn_auth.users a
      JOIN public.users b ON b.id=a.business_user_id WHERE a.id=$1 FOR SHARE OF a,b`,[storageId])).rows[0];
  }
  private sign(userId:string,family:string){return new SignJWT({sid:family}).setProtectedHeader({alg:'HS256'}).setSubject(userId).setIssuer('hkdn-auth').setAudience('hkdn-web').setIssuedAt().setExpirationTime('15m').sign(new TextEncoder().encode(this.settings.JWT_SECRET));}
  async rotate(token:string){
    const result=await this.db.transaction(async tx=>{
      const lookup=await tx.query('SELECT family_id FROM hkdn_auth.sessions WHERE token_hash=$1',[tokenHash(token)]);if(!lookup.rows.length)return null;
      await tx.query('SELECT pg_advisory_xact_lock(hashtextextended($1,0))',[lookup.rows[0].family_id]);
      const {rows}=await tx.query('SELECT * FROM hkdn_auth.sessions WHERE token_hash=$1 FOR UPDATE',[tokenHash(token)]);const s=rows[0];
      if(s.used_at){await tx.query('UPDATE hkdn_auth.sessions SET revoked_at=now() WHERE family_id=$1',[s.family_id]);await this.audit(tx,'session.replay',s.user_id);return null;}
      if(s.revoked_at||new Date(s.expires_at).getTime()<=Date.now())return null;
      const canonical=await this.sessionIdentity(tx,s.user_id);
      if(!canonical||canonical.status!=='active'){
        await tx.query('UPDATE hkdn_auth.sessions SET revoked_at=COALESCE(revoked_at,now()) WHERE family_id=$1',[s.family_id]);return null;
      }
      const refresh=randomBytes(32).toString('base64url');
      await tx.query('UPDATE hkdn_auth.sessions SET used_at=now() WHERE id=$1',[s.id]);
      await tx.query('INSERT INTO hkdn_auth.sessions(id,family_id,user_id,token_hash,expires_at) VALUES($1,$2,$3,$4,$5)',[randomUUID(),s.family_id,s.user_id,tokenHash(refresh),s.expires_at]);
      const user=await readBusinessUser(tx,canonical.id);return user?{refresh,user,family:s.family_id}:null;
    });
    if(!result)throw new Problem(401,'session-expired','Phiên làm việc đã hết hạn. Vui lòng đăng nhập lại.');
    return {refresh:result.refresh,access:await this.sign(result.user.id,result.family),user:result.user};
  }
  async me(token:string){
    const expired=()=>new Problem(401,'session-expired','Phiên làm việc đã hết hạn. Vui lòng đăng nhập lại.');
    let payload;
    try{({payload}=await jwtVerify(token,new TextEncoder().encode(this.settings.JWT_SECRET),{issuer:'hkdn-auth',audience:'hkdn-web',algorithms:['HS256']}));}
    catch{throw expired();}
    const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
    if(typeof payload.sub!=='string'||!uuid.test(payload.sub)||typeof payload.sid!=='string'||!uuid.test(payload.sid))throw expired();
    // Serialize with rotation/logout. Returning null (not throwing inside the
    // transaction) commits revocation; database failures remain diagnosable.
    const user=await this.db.transaction(async tx=>{
      await tx.query('SELECT pg_advisory_xact_lock(hashtextextended($1,0))',[payload.sid]);
      const session=(await tx.query(`SELECT user_id FROM hkdn_auth.sessions WHERE family_id=$1
        AND revoked_at IS NULL AND used_at IS NULL AND expires_at>now() LIMIT 1`,[payload.sid])).rows[0];
      if(!session)return null;
      const canonical=await this.sessionIdentity(tx,session.user_id);
      if(!canonical||canonical.id!==payload.sub||canonical.status!=='active'){
        await tx.query('UPDATE hkdn_auth.sessions SET revoked_at=COALESCE(revoked_at,now()) WHERE family_id=$1',[payload.sid]);return null;
      }
      return readBusinessUser(tx,canonical.id);
    });
    if(!user)throw expired();return user;
  }
  async logout(refresh:string){await this.db.transaction(async tx=>{
    const {rows}=await tx.query('SELECT family_id,user_id FROM hkdn_auth.sessions WHERE token_hash=$1',[tokenHash(refresh)]);if(!rows.length)return;
    await tx.query('SELECT pg_advisory_xact_lock(hashtextextended($1,0))',[rows[0].family_id]);
    await tx.query('UPDATE hkdn_auth.sessions SET revoked_at=now() WHERE family_id=$1',[rows[0].family_id]);await this.audit(tx,'session.revoked',rows[0].user_id);
  });}
  async cleanup(){await this.db.transaction(async tx=>{
    await tx.query("DELETE FROM hkdn_auth.rate_limits WHERE expires_at<now()-interval '1 day'");
    await tx.query("DELETE FROM hkdn_auth.challenges WHERE created_at<now()-interval '1 day'");
    await tx.query("DELETE FROM hkdn_auth.sessions WHERE expires_at<now()-interval '1 day'");
  });}
}
