import { recoverSession } from './session-recovery';

const API='/api/v1';
export class ApiError extends Error{constructor(message:string,public status:number,public retryAfter=0,public fields:{field:string;message:string}[]=[]){super(message);}}
export async function api<T=unknown>(path:string,method='GET',body?:unknown,allowRefresh=true):Promise<T>{
  let response:Response;
  const tenantId=typeof window==='undefined'?null:localStorage.getItem('hkdn_tenant_id');
  const doFetch=()=>fetch(API+path,{method,credentials:'include',cache:'no-store',signal:AbortSignal.timeout(10000),headers:{...(body?{'Content-Type':'application/json'}:{}),...(tenantId?{'X-Tenant-Id':tenantId}:{})},...(body?{body:JSON.stringify(body)}:{})});
  try{response=await doFetch();}
  catch{throw new ApiError('Không kết nối được máy chủ. Kiểm tra kết nối rồi thử lại.',0);}
  if(response.status===401&&allowRefresh&&path.startsWith('/me')){
    try{await refreshSession();response=await doFetch();}
    catch{/* fall through to original 401 handling */}
  }
  if(response.status===204)return undefined as T;
  const data=await response.json().catch(()=>({}));
  if(!response.ok)throw new ApiError(data.detail||'Không thể xử lý yêu cầu. Vui lòng thử lại.',response.status,Number(response.headers.get('Retry-After'))||0,data.errors||[]);
  return data;
}
export function message(e:unknown){return e instanceof Error?e.message:'Có lỗi xảy ra. Vui lòng thử lại.';}
export function rememberEmail(email:string){sessionStorage.setItem('hkdn.pendingEmail',email);sessionStorage.setItem('hkdn.otpNextSend',String(Date.now()+60000));}

let refreshing:Promise<unknown>|null=null;
export function refreshSession(){if(!refreshing)refreshing=api('/auth/tokens','POST').finally(()=>{refreshing=null;});return refreshing;}

export interface SessionUser {
  id: string;
  displayName: string;
  email?: string;
  phone?: string | null;
  avatarFileId?: string | null;
  avatarUrl?: string | null;
  status: string;
  createdAt?: string;
  emailVerifiedAt?: string | null;
  memberships: { id:string; tenantId: string; tenantName?:string; role: string; status?: string }[];
}
let sessionLoad: Promise<{ data: SessionUser }> | null = null;
export function loadSession() {
  if (!sessionLoad) {
    const load = () => api<{ data: SessionUser }>('/me');
    sessionLoad = typeof navigator !== 'undefined' && navigator.locks
      ? recoverSession(load, refreshSession, async operation => await navigator.locks.request('hkdn.session-recovery', operation))
      : load(); // Without cross-tab coordination, require login rather than risk replaying a refresh token.
    sessionLoad = sessionLoad
      .finally(() => { sessionLoad = null; });
  }
  return sessionLoad;
}
