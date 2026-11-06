import { readSettings } from './config';
import { PostgresDatabase,migrate } from './database';
const db=new PostgresDatabase(readSettings().DATABASE_URL);
migrate(db).then(()=>console.log('Schema hkdn_auth đã sẵn sàng.')).catch(()=>{console.error('Migration thất bại. Kiểm tra DATABASE_URL.');process.exitCode=1;}).finally(()=>db.close());
