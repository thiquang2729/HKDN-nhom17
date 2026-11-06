import nodemailer from 'nodemailer';
import { randomUUID } from 'node:crypto';
import type { Database } from './database';
import type { Settings } from './config';
import { decrypt } from './crypto';
export function gmailTransport(s:Settings){return nodemailer.createTransport({host:s.SMTP_HOST,port:s.SMTP_PORT,secure:s.SMTP_SECURE==='true',requireTLS:s.SMTP_SECURE!=='true'&&s.SMTP_HOST==='smtp.gmail.com',auth:s.SMTP_USER&&s.SMTP_PASS?{user:s.SMTP_USER,pass:s.SMTP_PASS.replace(/\s/g,'')}:undefined,connectionTimeout:10000,greetingTimeout:10000,socketTimeout:20000});}
export class MailWorker {
  private timer?:NodeJS.Timeout;private running=false;
  constructor(private db:Database,private settings:Settings,private transport=gmailTransport(settings)){}
  start(){this.timer=setInterval(()=>void this.tick().catch(()=>console.error('mail_worker_unavailable')),2000);this.timer.unref();}
  async stop(){if(this.timer)clearInterval(this.timer);while(this.running)await new Promise(r=>setTimeout(r,25));this.transport.close();}
  async tick(){if(this.running)return;this.running=true;try{
    const job=await this.db.transaction(async tx=>{
      await tx.query("UPDATE hkdn_auth.mail_jobs SET status='queued' WHERE status='sending' AND locked_at < now()-interval '2 minutes'");
      const result=await tx.query(`SELECT j.*,c.email,c.expires_at,c.consumed_at FROM hkdn_auth.mail_jobs j JOIN hkdn_auth.challenges c ON c.id=j.challenge_id
        WHERE j.status='queued' AND j.next_attempt_at<=now() ORDER BY j.created_at FOR UPDATE OF j SKIP LOCKED LIMIT 1`);
      const job=result.rows[0];if(!job)return;
      await tx.query("UPDATE hkdn_auth.mail_jobs SET status='sending',locked_at=now(),attempts=attempts+1 WHERE id=$1",[job.id]);return job;
    });
    if(!job)return;
    if(job.consumed_at||new Date(job.expires_at).getTime()<=Date.now()){await this.db.query("UPDATE hkdn_auth.mail_jobs SET status='expired',encrypted_payload=NULL WHERE id=$1",[job.id]);return;}
    try{const payload=decrypt(job.encrypted_payload,this.settings.MAIL_ENCRYPTION_KEY);
      await this.transport.sendMail({from:{name:this.settings.MAIL_FROM_NAME,address:this.settings.SMTP_USER||'hkdn@example.test'},to:job.email,subject:'Mã xác thực tài khoản HKDN',messageId:`<${job.id}@hkdn.local>`,text:`Mã xác thực HKDN của bạn: ${payload.code}\nMã có hiệu lực ${Math.floor(this.settings.OTP_TTL_SECONDS/60)} phút và chỉ sử dụng một lần.\nKhông chia sẻ mã này. Nếu bạn không đăng ký, hãy bỏ qua email này.`,html:`<div style="font-family:Arial,sans-serif;max-width:480px;margin:auto;color:#26343d"><h2 style="color:#18364c">HKDN</h2><h3>Xác minh email của bạn</h3><p>Nhập mã dưới đây tại màn hình đăng ký HKDN:</p><p style="font-size:32px;letter-spacing:8px;font-weight:bold">${payload.code}</p><p>Mã có hiệu lực ${Math.floor(this.settings.OTP_TTL_SECONDS/60)} phút, chỉ dùng một lần.</p><p>Không chia sẻ mã này. Nếu bạn không đăng ký tài khoản, hãy bỏ qua email này.</p></div>`});
      await this.db.query("UPDATE hkdn_auth.mail_jobs SET status='sent',encrypted_payload=NULL WHERE id=$1",[job.id]);
      await this.db.query("INSERT INTO hkdn_auth.audit_events(id,action) VALUES($1,'otp.delivery.sent')",[randomUUID()]);
    }catch{const failed=job.attempts+1>=3;
      await this.db.query("UPDATE hkdn_auth.mail_jobs SET status=$2,next_attempt_at=now()+interval '30 seconds',encrypted_payload=CASE WHEN $2='failed' THEN NULL ELSE encrypted_payload END WHERE id=$1",[job.id,failed?'failed':'queued']);
      console.error('otp_delivery_failed'); // Never log address, SMTP credentials, body or OTP.
    }
  }finally{this.running=false;}}
}
