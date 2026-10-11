const API=process.env.NEXT_PUBLIC_API_URL||'http://localhost:4000/api/v1';
export class ApiError extends Error{constructor(message:string,public status:number,public retryAfter=0,public fields:{field:string;message:string}[]=[]){super(message);}}
export async function api<T=any>(path:string,method='GET',body?:unknown):Promise<T>{
  let response:Response;
  try{response=await fetch(API+path,{method,credentials:'include',cache:'no-store',headers:body?{'Content-Type':'application/json'}:undefined,body:body?JSON.stringify(body):undefined});}
  catch{throw new ApiError('Không kết nối được máy chủ. Kiểm tra kết nối rồi thử lại.',0);}
  if(response.status===204)return undefined as T;
  const data=await response.json().catch(()=>({}));
  if(!response.ok)throw new ApiError(data.detail||'Không thể xử lý yêu cầu. Vui lòng thử lại.',response.status,Number(response.headers.get('Retry-After'))||0,data.errors||[]);
  return data;
}
export function message(e:unknown){return e instanceof Error?e.message:'Có lỗi xảy ra. Vui lòng thử lại.';}
export function rememberEmail(email:string){sessionStorage.setItem('hkdn.pendingEmail',email);sessionStorage.setItem('hkdn.otpNextSend',String(Date.now()+60000));}

let refreshing:Promise<unknown>|null=null;
export function refreshSession(){if(!refreshing)refreshing=api('/auth/tokens','POST').finally(()=>{refreshing=null;});return refreshing;}
