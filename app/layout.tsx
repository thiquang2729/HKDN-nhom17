import type {Metadata} from 'next';
import '@fontsource/be-vietnam-pro/400.css';
import '@fontsource/be-vietnam-pro/500.css';
import '@fontsource/be-vietnam-pro/600.css';
import '@fontsource/be-vietnam-pro/700.css';
import './globals.css';
export const metadata:Metadata={title:{default:'HKDN — Tài khoản',template:'%s | HKDN'},description:'Đăng ký, đăng nhập và xác minh tài khoản HKDN.'};
export default function RootLayout({children}:{children:React.ReactNode}){return <html lang="vi"><body>{children}</body></html>;}
