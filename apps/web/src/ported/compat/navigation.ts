import {useMemo} from 'react';
import {useLocation,useNavigate} from 'react-router-dom';
export function usePathname(){return useLocation().pathname;}
export function spaPath(destination:string){const url=new URL(destination,window.location.origin);return url.origin===window.location.origin?`${url.pathname}${url.search}${url.hash}`:destination;}
export function useRouter(){const navigate=useNavigate();return useMemo(()=>({push:(p:string)=>navigate(spaPath(p)),replace:(p:string)=>navigate(spaPath(p),{replace:true}),back:()=>navigate(-1),refresh:()=>navigate(0)}),[navigate]);}
