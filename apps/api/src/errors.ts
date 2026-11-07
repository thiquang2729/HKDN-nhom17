import { ArgumentsHost, Catch, ExceptionFilter, HttpException } from '@nestjs/common';
import { ZodError } from 'zod';
import { randomUUID } from 'node:crypto';
export class Problem extends Error { constructor(public status:number,public code:string,message:string,public retryAfter?:number){super(message);} }
@Catch()
export class ProblemFilter implements ExceptionFilter {
  catch(e:unknown,host:ArgumentsHost){const res=host.switchToHttp().getResponse();const requestId=randomUUID();
    let status=500,code='internal-error',detail='Hệ thống tạm thời không xử lý được yêu cầu. Vui lòng thử lại.';let errors:unknown[]=[];
    if(e instanceof Problem){status=e.status;code=e.code;detail=e.message;if(e.retryAfter)res.setHeader('Retry-After',e.retryAfter);}
    else if(e instanceof ZodError){status=422;code='validation-failed';detail='Vui lòng kiểm tra thông tin đã nhập.';errors=e.issues.map(x=>({field:x.path.join('.'),message:x.message}));}
    else if(e instanceof HttpException){status=e.getStatus();code='request-error';detail=status===404?'Không tìm thấy tài nguyên.':'Yêu cầu không hợp lệ.';}
    else {
      const failure = e instanceof Error ? e as Error & { code?: unknown; table?: unknown; column?: unknown; constraint?: unknown } : undefined;
      console.error(JSON.stringify({
        requestId,
        event:'request_failed',
        type:failure?.name || 'Unknown',
        databaseCode:typeof failure?.code==='string' ? failure.code : undefined,
        table:typeof failure?.table==='string' ? failure.table : undefined,
        column:typeof failure?.column==='string' ? failure.column : undefined,
        constraint:typeof failure?.constraint==='string' ? failure.constraint : undefined,
        message:failure?.message?.slice(0,300),
      }));
    }
    res.status(status).setHeader('X-Request-Id',requestId);res.type('application/problem+json').json({type:`urn:hkdn:problem:${code}`,title:code,status,detail,requestId,errors});
  }
}
