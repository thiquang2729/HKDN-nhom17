import dotenv from 'dotenv';import nodemailer from 'nodemailer';
dotenv.config({quiet:true});
const e=process.env;
if(!e.SMTP_USER||!e.SMTP_PASS){console.error('Chưa có SMTP_USER / SMTP_PASS trong .env. Dùng Gmail và Mật khẩu ứng dụng Google.');process.exitCode=1;}
else{const smtp=nodemailer.createTransport({host:e.SMTP_HOST||'smtp.gmail.com',port:Number(e.SMTP_PORT||465),secure:e.SMTP_SECURE!=='false',requireTLS:e.SMTP_SECURE==='false',auth:{user:e.SMTP_USER,pass:e.SMTP_PASS.replace(/\s/g,'')},connectionTimeout:10000,socketTimeout:15000});try{await smtp.verify();console.log('Gmail SMTP kết nối và xác thực thành công. Chưa gửi email.');}catch{console.error('Không xác thực được SMTP. Kiểm tra 2-Step Verification, Mật khẩu ứng dụng, kết nối mạng và chính sách tài khoản Workspace.');process.exitCode=1;}finally{smtp.close();}}
