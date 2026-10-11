import { randomBytes, randomInt, randomUUID } from 'node:crypto';
import { SignJWT, jwtVerify } from 'jose';
import { Database, Queryable } from './database';
import { Settings } from './config';
import { hashPassword,verifyPassword,tokenHash,codeHash,equalHash,encrypt } from './crypto';
import { Problem } from './errors';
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
  async register(input:{email:string;password:string;displayName:string},ip:string){
    await this.limit('register-ip',ip,10,600);await this.limit('send-email',input.email,1,60);
    const passwordHash=await hashPassword(input.password),context=randomBytes(32).toString('base64url');
    await this.db.transaction(async tx=>{
      // Always queue an ownership challenge, including for existing emails. Delivery status
      // must not reveal whether an account exists. Verification never overwrites a user.
      const id=randomUUID(),code=String(randomInt(0,1000000)).padStart(6,'0');
      await tx.query(`INSERT INTO hkdn_auth.challenges(id,context_hash,email,display_name,password_hash,code_hash,expires_at)
        VALUES($1,$2,$3,$4,$5,$6,now()+$7*interval '1 second')`,[id,tokenHash(context),input.email,input.displayName,passwordHash,codeHash(id,code,this.settings.OTP_SECRET),this.settings.OTP_TTL_SECONDS]);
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
      const created=await tx.query(`INSERT INTO hkdn_auth.users(id,email,display_name,password_hash) VALUES($1,$2,$3,$4) ON CONFLICT(email) DO NOTHING RETURNING id`,[randomUUID(),email,c.display_name,c.password_hash]);
      await tx.query("UPDATE hkdn_auth.challenges SET consumed_at=now(),password_hash='',code_hash='' WHERE id=$1",[c.id]);
      await this.audit(tx,'contact.verified',created.rows[0]?.id);return true;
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
    const {rows}=await this.db.query('SELECT * FROM hkdn_auth.users WHERE email=$1',[email]);const user=rows[0];
    const valid=await verifyPassword(password,user?.password_hash||await this.dummyHash);
    if(!user||!valid){await this.audit(this.db,'session.denied');throw new Problem(401,'invalid-credentials','Email hoặc mật khẩu chưa chính xác. Nếu vừa đăng ký, hãy xác minh email trước.');}
    const family=randomUUID(),refresh=randomBytes(32).toString('base64url');
    await this.db.transaction(async tx=>{await tx.query(`INSERT INTO hkdn_auth.sessions(id,family_id,user_id,token_hash,expires_at) VALUES($1,$2,$3,$4,now()+interval '30 days')`,[randomUUID(),family,user.id,tokenHash(refresh)]);await this.audit(tx,'session.created',user.id);});
    return {refresh,access:await this.sign(user.id,family),user:this.publicUser(user)};
  }
  private publicUser(u:any){return {id:u.id,displayName:u.display_name,email:u.email,status:'verified',memberships:[]};}
  private sign(userId:string,family:string){return new SignJWT({sid:family}).setProtectedHeader({alg:'HS256'}).setSubject(userId).setIssuer('hkdn-auth').setAudience('hkdn-web').setIssuedAt().setExpirationTime('15m').sign(new TextEncoder().encode(this.settings.JWT_SECRET));}
  async rotate(token:string){
    const result=await this.db.transaction(async tx=>{
      const lookup=await tx.query('SELECT family_id FROM hkdn_auth.sessions WHERE token_hash=$1',[tokenHash(token)]);if(!lookup.rows.length)return null;
      await tx.query('SELECT pg_advisory_xact_lock(hashtextextended($1,0))',[lookup.rows[0].family_id]);
      const {rows}=await tx.query('SELECT * FROM hkdn_auth.sessions WHERE token_hash=$1 FOR UPDATE',[tokenHash(token)]);const s=rows[0];
      if(s.used_at){await tx.query('UPDATE hkdn_auth.sessions SET revoked_at=now() WHERE family_id=$1',[s.family_id]);await this.audit(tx,'session.replay',s.user_id);return null;}
      if(s.revoked_at||new Date(s.expires_at).getTime()<=Date.now())return null;
      const refresh=randomBytes(32).toString('base64url');
      await tx.query('UPDATE hkdn_auth.sessions SET used_at=now() WHERE id=$1',[s.id]);
      await tx.query('INSERT INTO hkdn_auth.sessions(id,family_id,user_id,token_hash,expires_at) VALUES($1,$2,$3,$4,$5)',[randomUUID(),s.family_id,s.user_id,tokenHash(refresh),s.expires_at]);
      const user=(await tx.query('SELECT * FROM hkdn_auth.users WHERE id=$1',[s.user_id])).rows[0];return {refresh,user,family:s.family_id};
    });
    if(!result)throw new Problem(401,'session-expired','Phiên làm việc đã hết hạn. Vui lòng đăng nhập lại.');
    return {refresh:result.refresh,access:await this.sign(result.user.id,result.family),user:this.publicUser(result.user)};
  }
  async me(token:string){
    try{const {payload}=await jwtVerify(token,new TextEncoder().encode(this.settings.JWT_SECRET),{issuer:'hkdn-auth',audience:'hkdn-web',algorithms:['HS256']});
      const {rows}=await this.db.query(`SELECT u.* FROM hkdn_auth.users u WHERE u.id=$1 AND EXISTS(SELECT 1 FROM hkdn_auth.sessions s WHERE s.family_id=$2 AND s.user_id=u.id AND s.revoked_at IS NULL AND s.used_at IS NULL AND s.expires_at>now())`,[payload.sub,payload.sid]);
      if(!rows.length)throw new Error('revoked');return this.publicUser(rows[0]);
    }catch{throw new Problem(401,'session-expired','Phiên làm việc đã hết hạn. Vui lòng đăng nhập lại.');}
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
