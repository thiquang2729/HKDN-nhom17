const {createRequire}=require('node:module');
const {readFileSync,writeFileSync}=require('node:fs');
const {randomUUID}=require('node:crypto');
const path=require('node:path');
const assert=require('node:assert/strict');
const req=createRequire(path.resolve(__dirname,'../../../package.json'));
const {PGlite}=req('@electric-sql/pglite');
const {btree_gist}=req('@electric-sql/pglite/contrib/btree_gist');
const base=path.resolve(__dirname,'..');
const ids=Object.fromEntries(['admin','manager','r1','r2','p1','p2','floor','room1','room2','room3','c1','c2','photo','proof','report','period','i1','i2','category'].map(k=>[k,randomUUID()]));
const outcomes=[];
const realUrl=process.env.HKDN_INTERNAL_TEST_URL;
let db;
if(realUrl){
 const pg=req('pg');
 const c=new pg.Client({connectionString:realUrl});
 db={connect:()=>c.connect(),exec:q=>c.query(q),query:async(q,p)=>{const r=await c.query(q,p);return {...r,affectedRows:r.rowCount};},transaction:async fn=>{await c.query('BEGIN');try{const r=await fn(db);await c.query('COMMIT');return r;}catch(e){await c.query('ROLLBACK');throw e;}},close:()=>c.end()};
}else db=new PGlite({extensions:{btree_gist}});
async function actor(id,fn){return db.transaction(async tx=>{await tx.exec('SET LOCAL ROLE hkdn_internal_runtime');await tx.query("SELECT set_config('app.actor_id',$1,true)",[id||'']);return fn(tx);});}
async function test(name,fn){try{await fn();outcomes.push({name,status:'PASS'});console.log('PASS',name);}catch(e){outcomes.push({name,status:'FAIL',error:e.message});console.log('FAIL',name,e.message);}}
async function denied(fn,pattern){await assert.rejects(fn,pattern);}
async function payment(amount,key,version){return actor(ids.manager,async tx=>(await tx.query(`SELECT app.record_manual_payment($1,'cash',$2,'2026-11-11T12:00:00Z','received cash',$3,$4,$5,NULL) id`,[ids.i1,amount,ids.proof,key,version])).rows[0].id);}
(async()=>{
 if(db.connect)await db.connect();
 await db.exec(readFileSync(path.join(base,'migrations/0001_internal.sql'),'utf8'));
 await db.exec("DO $$ BEGIN IF NOT EXISTS(SELECT 1 FROM pg_roles WHERE rolname='hkdn_internal_runtime') THEN CREATE ROLE hkdn_internal_runtime NOLOGIN NOSUPERUSER NOBYPASSRLS; END IF; END $$;");
 await db.exec(readFileSync(path.join(base,'runtime-grants.sql'),'utf8'));
 await db.exec("DO $$ BEGIN IF NOT EXISTS(SELECT 1 FROM pg_roles WHERE rolname='hkdn_internal_identity') THEN CREATE ROLE hkdn_internal_identity NOLOGIN NOSUPERUSER NOBYPASSRLS; END IF; END $$;");
 await db.exec(readFileSync(path.join(base,'identity-grants.sql'),'utf8'));
 for(const [name,role] of [['admin','admin'],['manager','manager'],['r1','resident'],['r2','resident']])await db.query("INSERT INTO users(id,role,status,email,display_name,password_hash,email_verified_at) VALUES($1,$2,'active',$3,$3,'scrypt:test:nonsecretfixturehash',now())",[ids[name],role,name+'@fixture.invalid']);
 await db.query("SELECT set_config('app.actor_id',$1,false)",[ids.admin]);
 await db.query("INSERT INTO property_settings(name,address) VALUES('Fixture property','Fixture address')");
 await db.query("INSERT INTO floors(id,name,sort_order) VALUES($1,'Ground',0)",[ids.floor]);
 for(let n=1;n<=3;n++)await db.query('INSERT INTO rooms(id,floor_id,code,display_name) VALUES($1,$2,$3,$3)',[ids['room'+n],ids.floor,'P'+n]);
 for(let n=1;n<=2;n++)await db.query('INSERT INTO residents(id,user_id,full_name) VALUES($1,$2,$3)',[ids['p'+n],ids['r'+n],'Resident '+n]);
 for(const [key,purpose] of [['photo','meter_photo'],['proof','payment_evidence'],['report','financial_report']])await db.query("INSERT INTO files(id,purpose,bucket,object_key,content_type,byte_size,sha256,state,uploaded_by_user_id) VALUES($1::uuid,$2,'fixture',$1::uuid::text,'image/png',1,decode(repeat('aa',32),'hex'),'available',$3)",[ids[key],purpose,ids.admin]);
 for(let n=1;n<=2;n++){
 await db.transaction(async tx=>{
 await tx.query("INSERT INTO contracts(id,room_id,contract_number,starts_on,ends_on,rent_vnd,created_by_user_id) VALUES($1,$2,$3,current_date-30,current_date+365,1000,$4)",[ids['c'+n],ids['room'+n],'C'+n,ids.admin]);
 await tx.query('INSERT INTO contract_participants(contract_id,resident_id,is_primary_payer) VALUES($1,$2,true)',[ids['c'+n],ids['p'+n]]);
 await tx.query("UPDATE contracts SET status='active' WHERE id=$1",[ids['c'+n]]);
 });}
 await db.query("INSERT INTO billing_periods(id,starts_on,ends_on,due_on) VALUES($1,current_date-15,current_date+15,current_date+20)",[ids.period]);
 for(let n=1;n<=2;n++){
 await db.query('INSERT INTO invoices(id,contract_id,billing_period_id,invoice_number,current_total_vnd,due_on) VALUES($1,$2,$3,$4,1000,current_date+10)',[ids['i'+n],ids['c'+n],ids.period,'INV'+n]);
 await db.query("INSERT INTO invoice_lines(invoice_id,kind,description,quantity,unit_price_vnd,amount_vnd) VALUES($1,'rent','Rent',1,1000,1000)",[ids['i'+n]]);
 await db.query("UPDATE invoices SET status='issued' WHERE id=$1",[ids['i'+n]]);
 }
 await db.query('INSERT INTO ticket_categories(id,name) VALUES($1,$2)',[ids.category,'Repair']);
 await test('exactly three roles; legacy role rejected',async()=>{
 assert.deepEqual((await db.query("SELECT enumlabel FROM pg_enum WHERE enumtypid='app_role'::regtype ORDER BY enumsortorder")).rows.map(x=>x.enumlabel),['admin','manager','resident']);
 await denied(()=>db.query("SELECT 'landlord'::app_role"),/invalid input/);
 });
 await test('single-property constraint',()=>denied(()=>db.query("INSERT INTO property_settings(id,name,address) VALUES(2,'Second','No')"),/check constraint/));
 await test('runtime has no superuser/bypass or ownership',async()=>{
 const r=(await db.query("SELECT rolsuper,rolbypassrls FROM pg_roles WHERE rolname='hkdn_internal_runtime'")).rows[0];assert.equal(r.rolsuper,false);assert.equal(r.rolbypassrls,false);
 assert.equal((await db.query("SELECT count(*)::int n FROM pg_class WHERE relnamespace='public'::regnamespace AND relowner=(SELECT oid FROM pg_roles WHERE rolname='hkdn_internal_runtime')")).rows[0].n,0);
 });
 await test('missing actor denies room rows',async()=>assert.equal((await actor(null,tx=>tx.query('SELECT id FROM rooms'))).rows.length,0));
 await test('missing actor cannot create even a resident account',()=>denied(()=>actor(null,tx=>tx.query("SELECT app.create_account('resident','unauthorized@fixture.invalid',NULL,'No','scrypt:fixture:not-a-real-password')")),/denied/));
 await test('manager creates resident but cannot create/assign manager or admin',async()=>{
 const r=await actor(ids.manager,tx=>tx.query("SELECT app.create_account('resident','new@fixture.invalid',NULL,'New','scrypt:fixture:not-a-real-password') id"));assert.ok(r.rows[0].id);
 for(const role of ['admin','manager'])await denied(()=>actor(ids.manager,tx=>tx.query('SELECT app.create_account($1,NULL,$2,$3,$4)',[role,'000'+role,'Denied','scrypt:fixture:not-a-real-password'])),/denied/);
 await denied(()=>actor(ids.manager,tx=>tx.query("SELECT app.set_account_role($1,'admin')",[ids.r1])),/only admin/);
 await denied(()=>actor(ids.manager,tx=>tx.query("UPDATE users SET role='admin' WHERE id=$1",[ids.manager])),/permission denied/);
 });
 let newContract;
 await test('manager creates contract bundle atomically',async()=>{
 newContract=await actor(ids.manager,async tx=>{
 const c=(await tx.query("INSERT INTO contracts(room_id,contract_number,starts_on,ends_on,rent_vnd,created_by_user_id) VALUES($1,'MANAGER-DRAFT',current_date,current_date+30,1000,$2) RETURNING id",[ids.room3,ids.manager])).rows[0].id;
 await tx.query('INSERT INTO contract_participants(contract_id,resident_id,is_primary_payer) VALUES($1,$2,true)',[c,ids.p1]);return c;});
 assert.ok(newContract);
 });
 await test('manager cannot edit/delete/activate saved contract',async()=>{
 for(const q of ["UPDATE contracts SET rent_vnd=2 WHERE id=$1","DELETE FROM contracts WHERE id=$1","UPDATE contracts SET status='active' WHERE id=$1"]){const r=await actor(ids.manager,tx=>tx.query(q,[newContract]));assert.equal(r.affectedRows,0);}
 await denied(()=>actor(ids.manager,tx=>tx.query('INSERT INTO contract_participants(contract_id,resident_id) VALUES($1,$2)',[newContract,ids.p2])),/saved contract bundle/);
 });
 await test('active contract must retain primary payer; overlapping occupancy rejected',async()=>{
 await denied(()=>db.transaction(tx=>tx.query('DELETE FROM contract_participants WHERE contract_id=$1',[ids.c1])),/retain exactly one/);
 await denied(()=>db.transaction(async tx=>{const c=(await tx.query("INSERT INTO contracts(room_id,contract_number,starts_on,ends_on,rent_vnd,created_by_user_id) VALUES($1,'OVERLAP',current_date,current_date+30,1000,$2) RETURNING id",[ids.room1,ids.admin])).rows[0].id;await tx.query('INSERT INTO contract_participants(contract_id,resident_id,is_primary_payer) VALUES($1,$2,true)',[c,ids.p2]);await tx.query("UPDATE contracts SET status='active' WHERE id=$1",[c]);}),/exclusion constraint|room not released/);
 });
 await test('manager denied report, ledger rows and report file',async()=>{
 await denied(()=>actor(ids.manager,tx=>tx.query("SELECT app.monthly_financial_report('2026-11-01','2026-11-30')")),/admin-only/);
 assert.equal((await actor(ids.manager,tx=>tx.query('SELECT * FROM cash_ledger_entries'))).rows.length,0);
 assert.equal((await actor(ids.manager,tx=>tx.query('SELECT * FROM files WHERE id=$1',[ids.report]))).rows.length,0);
 });
 await test('resident sees only own invoices and contracts',async()=>{
 assert.deepEqual((await actor(ids.r1,tx=>tx.query('SELECT id FROM invoices'))).rows.map(x=>x.id),[ids.i1]);
 assert.equal((await actor(ids.r1,tx=>tx.query('SELECT id FROM contracts WHERE id=$1',[ids.c2]))).rows.length,0);
 });
 await test('resident can choose active ticket category; manager can read property settings',async()=>{
 assert.equal((await actor(ids.r1,tx=>tx.query('SELECT id FROM ticket_categories WHERE active'))).rows.length,1);
 assert.equal((await actor(ids.manager,tx=>tx.query('SELECT id FROM property_settings'))).rows.length,1);
 });
 await test('resident updates own profile without relinking or changing identity fields',async()=>{
 assert.equal((await actor(ids.r1,tx=>tx.query("UPDATE residents SET full_name='New name' WHERE id=$1 RETURNING full_name",[ids.p1]))).rows[0].full_name,'New name');
 assert.equal((await actor(ids.r1,tx=>tx.query("UPDATE residents SET full_name='Wrong' WHERE id=$1",[ids.p2]))).affectedRows,0);
 await denied(()=>actor(ids.r1,tx=>tx.query('UPDATE residents SET user_id=$1 WHERE id=$2',[ids.r2,ids.p1])),/immutable|not self editable/);
 });
 await test('manual readings require correct evidence and non-negative consumption',async()=>{
 await denied(()=>actor(ids.manager,tx=>tx.query("INSERT INTO manual_meter_readings(room_id,utility,billing_period_id,previous_value,current_value,read_at,evidence_file_id,captured_by_user_id) VALUES($1,'electricity',$2,10,20,now(),$3,$4)",[ids.room1,ids.period,ids.proof,ids.manager])),/correct purpose/);
 await denied(()=>actor(ids.manager,tx=>tx.query("INSERT INTO manual_meter_readings(room_id,utility,billing_period_id,previous_value,current_value,read_at,evidence_file_id,captured_by_user_id) VALUES($1,'electricity',$2,10,5,now(),$3,$4)",[ids.room1,ids.period,ids.photo,ids.manager])),/check constraint/);
 const r=await actor(ids.manager,tx=>tx.query("INSERT INTO manual_meter_readings(room_id,utility,billing_period_id,previous_value,current_value,read_at,evidence_file_id,captured_by_user_id) VALUES($1,'electricity',$2,10,20,now(),$3,$4) RETURNING id",[ids.room1,ids.period,ids.photo,ids.manager]));assert.ok(r.rows[0].id);
 });
 const request=randomUUID();
 await test('partial manual payment and exact idempotent retry',async()=>{
 const a=await payment(400,request,2);const b=await payment(400,request,2);assert.equal(a,b);
 assert.equal((await db.query('SELECT count(*)::int n FROM payments WHERE invoice_id=$1',[ids.i1])).rows[0].n,1);
 assert.equal(Number((await actor(ids.r1,tx=>tx.query('SELECT outstanding_vnd FROM app.invoice_balances WHERE id=$1',[ids.i1]))).rows[0].outstanding_vnd),600);
 });
 await test('reused key with changed body and stale version rejected',async()=>{
 await denied(()=>payment(401,request,2),/idempotency key reused/);
 await denied(()=>payment(10,randomUUID(),2),/stale invoice/);
 });
 await test('overpayment creates pending excess, one allocation and one cash receipt',async()=>{
 const p=await payment(1000,randomUUID(),3);
 assert.equal(Number((await db.query('SELECT excess_vnd FROM payment_exceptions WHERE payment_id=$1',[p])).rows[0].excess_vnd),400);
 assert.equal(Number((await db.query('SELECT amount_vnd FROM payment_allocations WHERE payment_id=$1',[p])).rows[0].amount_vnd),600);
 assert.equal((await db.query('SELECT count(*)::int n FROM cash_ledger_entries WHERE payment_id=$1',[p])).rows[0].n,1);
 assert.equal((await db.query('SELECT status FROM invoices WHERE id=$1',[ids.i1])).rows[0].status,'paid');
 });
 await test('resident cannot record a payment; manager cannot forge allocation',async()=>{
 await denied(()=>actor(ids.r1,tx=>tx.query("SELECT app.record_manual_payment($1,'cash',1,now(),'fake receipt',$2,$3,2,NULL)",[ids.i2,ids.proof,randomUUID()])),/denied/);
 await denied(()=>actor(ids.manager,tx=>tx.query('INSERT INTO payment_allocations(payment_id,invoice_id,amount_vnd) VALUES($1,$2,1)',[randomUUID(),ids.i1])),/permission denied/);
 });
 await test('issued lines, payment-bearing void and finance/audit mutation rejected',async()=>{
 await denied(()=>actor(ids.manager,tx=>tx.query('UPDATE invoice_lines SET amount_vnd=1 WHERE invoice_id=$1',[ids.i1])),/immutable/);
 await denied(()=>actor(ids.admin,tx=>tx.query("UPDATE invoices SET status='void' WHERE id=$1",[ids.i1])),/payment-bearing/);
 await denied(()=>db.query("UPDATE payments SET reason='changed'"),/append-only/);
 await denied(()=>db.query("DELETE FROM audit_events"),/append-only/);
 });
 await test('resident ticket scope and manager assignment/acceptance workflow',async()=>{
 await denied(()=>actor(ids.r1,tx=>tx.query('INSERT INTO tickets(room_id,reporter_resident_id,category_id,description,created_by_user_id) VALUES($1,$2,$3,$4,$5)',[ids.room2,ids.p1,ids.category,'Wrong room',ids.r1])),/scope denied|row-level/);
 const t=(await actor(ids.r1,tx=>tx.query('INSERT INTO tickets(room_id,reporter_resident_id,category_id,description,created_by_user_id) VALUES($1,$2,$3,$4,$5) RETURNING id',[ids.room1,ids.p1,ids.category,'Repair',ids.r1]))).rows[0].id;
 await denied(()=>actor(ids.manager,tx=>tx.query("UPDATE tickets SET assigned_user_id=$1,status='assigned' WHERE id=$2",[ids.r2,t])),/assignee/);
 await actor(ids.manager,tx=>tx.query("UPDATE tickets SET assigned_user_id=$1,status='assigned' WHERE id=$2",[ids.admin,t]));
 await actor(ids.manager,tx=>tx.query("UPDATE tickets SET status='in_progress' WHERE id=$1",[t]));
 await actor(ids.manager,tx=>tx.query("UPDATE tickets SET status='awaiting_acceptance' WHERE id=$1",[t]));
 await actor(ids.r1,tx=>tx.query("UPDATE tickets SET status='completed',rating=5 WHERE id=$1",[t]));
 assert.equal((await db.query('SELECT count(*)::int n FROM ticket_work_logs WHERE ticket_id=$1',[t])).rows[0].n,5);
 assert.equal((await actor(ids.r2,tx=>tx.query('SELECT id FROM tickets WHERE id=$1',[t]))).rows.length,0);
 });
 await test('manager publishes notices; resident cannot see drafts; edits retain revision',async()=>{
 const n=(await actor(ids.manager,tx=>tx.query("INSERT INTO notices(title,body,author_user_id) VALUES('Notice','Body',$1) RETURNING id",[ids.manager]))).rows[0].id;
 assert.equal((await actor(ids.r1,tx=>tx.query('SELECT id FROM notices WHERE id=$1',[n]))).rows.length,0);
 await actor(ids.manager,tx=>tx.query("UPDATE notices SET status='published' WHERE id=$1",[n]));
 assert.equal((await actor(ids.r1,tx=>tx.query('SELECT id FROM notices WHERE id=$1',[n]))).rows.length,1);
 await actor(ids.manager,tx=>tx.query("UPDATE notices SET body='Revised' WHERE id=$1",[n]));
 assert.equal((await db.query('SELECT count(*)::int n FROM notice_revisions WHERE notice_id=$1',[n])).rows[0].n,2);
 });
 if(realUrl){
 const pg=req('pg');
 async function parallelPayment(key,version){const c=new pg.Client({connectionString:realUrl});await c.connect();try{await c.query('BEGIN');await c.query('SET LOCAL ROLE hkdn_internal_runtime');await c.query("SELECT set_config('app.actor_id',$1,true)",[ids.manager]);const r=await c.query("SELECT app.record_manual_payment($1,'cash',200,'2026-11-11T12:00:00Z','parallel fixture',$2,$3,$4,NULL) id",[ids.i2,ids.proof,key,version]);await c.query('COMMIT');return r.rows[0].id;}catch(e){await c.query('ROLLBACK');throw e;}finally{await c.end();}}
 await test('real PostgreSQL concurrent unique payments serialize and reject stale version',async()=>{
 const results=await Promise.allSettled([parallelPayment(randomUUID(),2),parallelPayment(randomUUID(),2)]);
 assert.equal(results.filter(x=>x.status==='fulfilled').length,1);assert.equal(results.filter(x=>x.status==='rejected').length,1);
 assert.equal((await db.query('SELECT count(*)::int n FROM payments WHERE invoice_id=$1',[ids.i2])).rows[0].n,1);
 });
 await test('real PostgreSQL concurrent duplicate request creates one payment/receipt',async()=>{
 const key=randomUUID();const [a,b]=await Promise.all([parallelPayment(key,3),parallelPayment(key,3)]);assert.equal(a,b);
 assert.equal((await db.query('SELECT count(*)::int n FROM payments WHERE request_key=$1',[key])).rows[0].n,1);
 assert.equal((await db.query('SELECT count(*)::int n FROM cash_ledger_entries WHERE payment_id=$1',[a])).rows[0].n,1);
 });
 }
 await test('review: initial/contact-change purpose separate; profile photo must have correct purpose',async()=>{
 await denied(()=>db.query("INSERT INTO contact_verification_challenges(user_id,contact,channel,purpose,code_hash,expires_at) VALUES($1,'new@fixture.invalid','email','admin_grant','hash',now()+interval '5 minutes')",[ids.r1]),/check constraint/);
 await denied(()=>actor(ids.r1,tx=>tx.query('UPDATE residents SET profile_photo_file_id=$1 WHERE id=$2',[ids.report,ids.p1])),/correct purpose/);
 await denied(()=>actor(ids.manager,tx=>tx.query("UPDATE residents SET national_id_ciphertext=decode('aa','hex') WHERE id=$1",[ids.p1])),/check constraint/);
 });
 await test('review: self-account works without permission to edit another account',async()=>{
 await actor(ids.manager,tx=>tx.query("SELECT app.update_own_display_name('Manager edited')"));
 assert.equal((await db.query('SELECT display_name FROM users WHERE id=$1',[ids.manager])).rows[0].display_name,'Manager edited');
 await denied(()=>actor(ids.manager,tx=>tx.query("SELECT app.set_account_status($1,'disabled')",[ids.r1])),/admin-only/);
 });
 await test('review: private Identity pool reads credentials but cannot grant role or operate rooms',async()=>{
 await db.transaction(async tx=>{
 await tx.exec('SET LOCAL ROLE hkdn_internal_identity');
 assert.ok((await tx.query('SELECT password_hash FROM users WHERE id=$1',[ids.r1])).rows[0].password_hash);
 });
 await denied(()=>db.transaction(async tx=>{await tx.exec('SET LOCAL ROLE hkdn_internal_identity');await tx.query("UPDATE users SET role='admin' WHERE id=$1",[ids.r1]);}),/permission denied/);
 await denied(()=>db.transaction(async tx=>{await tx.exec('SET LOCAL ROLE hkdn_internal_identity');await tx.query("UPDATE users SET status='active' WHERE id=$1",[ids.r1]);}),/permission denied/);
 await denied(()=>db.transaction(async tx=>{await tx.exec('SET LOCAL ROLE hkdn_internal_identity');await tx.query('SELECT * FROM rooms');}),/permission denied/);
 });
 await test('review: physical columns and FK count match the ORM model metadata',async()=>{
 const m=JSON.parse(readFileSync(path.join(base,'model.json'),'utf8'));
 for(const t of m.tables){
 const actual=(await db.query("SELECT column_name,is_nullable FROM information_schema.columns WHERE table_schema='public' AND table_name=$1 ORDER BY ordinal_position",[t.name])).rows;
 assert.deepEqual(actual.map(x=>x.column_name),t.fields.map(x=>x.name),t.name);
 for(let n=0;n<t.fields.length;n++)assert.equal(actual[n].is_nullable,t.fields[n].opts.includes('nullable')?'YES':'NO',t.name+'.'+t.fields[n].name);
 const expected=t.fields.filter(f=>f.opts.some(o=>o.startsWith('fk:'))).length;
 const fks=(await db.query("SELECT count(*)::int n FROM pg_constraint WHERE contype='f' AND conrelid=$1::regclass",['public.'+t.name])).rows[0].n;
 assert.equal(fks,expected,t.name+' FK count');
 }
 });
 await test('review: inactive room excluded from matrix',async()=>{
 const inactive=randomUUID();await actor(ids.manager,tx=>tx.query("INSERT INTO rooms(id,floor_id,code,display_name,operational_status) VALUES($1,$2,'INACTIVE','Inactive','inactive')",[inactive,ids.floor]));
 assert.equal((await actor(ids.manager,tx=>tx.query('SELECT * FROM app.room_matrix WHERE id=$1',[inactive]))).rows.length,0);
 });
 await test('review: expired unreleased room stays held; future active contract is reserved',async()=>{
 await db.query("UPDATE contracts SET status='expired',ends_on=current_date-1 WHERE id=$1",[ids.c1]);
 assert.equal((await actor(ids.manager,tx=>tx.query('SELECT display_status FROM app.room_matrix WHERE id=$1',[ids.room1]))).rows[0].display_status,'expiring');
 assert.equal((await actor(ids.r1,tx=>tx.query('SELECT app.has_current_room($1) allowed',[ids.room1]))).rows[0].allowed,true);
 await denied(()=>db.transaction(async tx=>{
 const c=(await tx.query("INSERT INTO contracts(room_id,contract_number,starts_on,ends_on,rent_vnd,created_by_user_id) VALUES($1,'REVIEW-NOT-RELEASED',current_date,current_date+10,1000,$2) RETURNING id",[ids.room1,ids.admin])).rows[0].id;
 await tx.query('INSERT INTO contract_participants(contract_id,resident_id,is_primary_payer) VALUES($1,$2,true)',[c,ids.p2]);await tx.query("UPDATE contracts SET status='active' WHERE id=$1",[c]);
 }),/room not released/);
 await db.query("UPDATE contracts SET status='active',ends_on=current_date+365 WHERE id=$1",[ids.c1]);
 await db.transaction(async tx=>{
 const c=(await tx.query("INSERT INTO contracts(room_id,contract_number,starts_on,ends_on,rent_vnd,created_by_user_id) VALUES($1,'REVIEW-FUTURE',current_date+30,current_date+60,1000,$2) RETURNING id",[ids.room3,ids.admin])).rows[0].id;
 await tx.query('INSERT INTO contract_participants(contract_id,resident_id,is_primary_payer) VALUES($1,$2,true)',[c,ids.p2]);await tx.query("UPDATE contracts SET status='active' WHERE id=$1",[c]);
 });
 assert.equal((await actor(ids.manager,tx=>tx.query('SELECT display_status FROM app.room_matrix WHERE id=$1',[ids.room3]))).rows[0].display_status,'reserved');
 });
 await test('review: resident cannot see draft invoice/lines but may read evidence of issued own invoice',async()=>{
 const period=randomUUID(),invoice=randomUUID(),reading=randomUUID(),plan=randomUUID();
 await db.query('INSERT INTO billing_periods(id,starts_on,ends_on,due_on) VALUES($1,current_date+30,current_date+59,current_date+60)',[period]);
 await db.query("INSERT INTO tariff_plans(id,utility,name,pricing_method,valid_from) VALUES($1,'electricity','Review plan','tiered',current_date)",[plan]);
 await db.query('INSERT INTO tariff_tiers(tariff_plan_id,position,from_quantity,to_quantity,unit_price_vnd) VALUES($1,1,0,10,100)',[plan]);
 await actor(ids.manager,tx=>tx.query("INSERT INTO manual_meter_readings(id,room_id,utility,billing_period_id,previous_value,current_value,read_at,evidence_file_id,captured_by_user_id) VALUES($1,$2,'electricity',$3,20,21,now(),$4,$5)",[reading,ids.room1,period,ids.photo,ids.manager]));
 await db.query("INSERT INTO invoices(id,contract_id,billing_period_id,invoice_number,current_total_vnd,due_on) VALUES($1,$2,$3,'REVIEW-UTILITY',100,current_date+60)",[invoice,ids.c1,period]);
 await db.query("INSERT INTO invoice_lines(invoice_id,kind,description,quantity,unit_price_vnd,amount_vnd,manual_reading_id,tariff_plan_id) VALUES($1,'electricity','Review electricity',1,100,100,$2,$3)",[invoice,reading,plan]);
 assert.equal((await actor(ids.r1,tx=>tx.query('SELECT id FROM invoices WHERE id=$1',[invoice]))).rows.length,0);
 assert.equal((await actor(ids.r1,tx=>tx.query('SELECT id FROM invoice_lines WHERE invoice_id=$1',[invoice]))).rows.length,0);
 assert.equal((await actor(ids.r1,tx=>tx.query('SELECT id FROM manual_meter_readings WHERE id=$1',[reading]))).rows.length,0);
 await db.query("UPDATE invoices SET status='issued' WHERE id=$1",[invoice]);
 assert.equal((await actor(ids.r1,tx=>tx.query('SELECT current_value FROM manual_meter_readings WHERE id=$1',[reading]))).rows.length,1);
 assert.equal((await actor(ids.r2,tx=>tx.query('SELECT current_value FROM manual_meter_readings WHERE id=$1',[reading]))).rows.length,0);
 await denied(()=>db.query('INSERT INTO tariff_tiers(tariff_plan_id,position,from_quantity,unit_price_vnd) VALUES($1,2,10,100)',[plan]),/used pricing immutable/);
 await db.query("UPDATE invoices SET status='void' WHERE id=$1",[invoice]);
 await denied(()=>db.query("UPDATE invoices SET status='issued' WHERE id=$1",[invoice]),/void invoice is terminal/);
 });
 await test('review: operator cannot forge resident acceptance/rating',async()=>{
 const ticket=(await actor(ids.r1,tx=>tx.query('INSERT INTO tickets(room_id,reporter_resident_id,category_id,description,created_by_user_id) VALUES($1,$2,$3,$4,$5) RETURNING id',[ids.room1,ids.p1,ids.category,'Review acceptance',ids.r1]))).rows[0].id;
 await actor(ids.manager,tx=>tx.query("UPDATE tickets SET status='in_progress' WHERE id=$1",[ticket]));
 await actor(ids.manager,tx=>tx.query("UPDATE tickets SET status='awaiting_acceptance' WHERE id=$1",[ticket]));
 await denied(()=>actor(ids.manager,tx=>tx.query("UPDATE tickets SET status='completed',rating=5 WHERE id=$1",[ticket])),/acceptance belongs/);
 await actor(ids.r1,tx=>tx.query("UPDATE tickets SET status='completed',rating=4 WHERE id=$1",[ticket]));
 });
 await test('review: exception amount immutable; admin resolution records actor/time and audit',async()=>{
 const e=(await db.query('SELECT id,excess_vnd FROM payment_exceptions LIMIT 1')).rows[0];
 await denied(()=>actor(ids.admin,tx=>tx.query('UPDATE payment_exceptions SET excess_vnd=1 WHERE id=$1',[e.id])),/amount immutable/);
 await actor(ids.admin,tx=>tx.query("UPDATE payment_exceptions SET state='resolved',resolution_note='Approved review with linked accounting evidence' WHERE id=$1",[e.id]));
 const final=(await db.query('SELECT resolved_by_user_id,resolved_at FROM payment_exceptions WHERE id=$1',[e.id])).rows[0];assert.equal(final.resolved_by_user_id,ids.admin);assert.ok(final.resolved_at);
 assert.ok((await db.query("SELECT id FROM audit_events WHERE target_type='payment_exceptions' AND target_id=$1",[e.id])).rows.length);
 });
 await test('review: confirmed settlement requires typed calculation and cannot be edited/deleted',async()=>{
 const settlement=(await actor(ids.admin,tx=>tx.query('INSERT INTO settlements(contract_id,move_out_on) VALUES($1,current_date) RETURNING id,calculation_snapshot',[ids.c1]))).rows[0];
 assert.equal(settlement.calculation_snapshot,null);
 await denied(()=>actor(ids.admin,tx=>tx.query("UPDATE settlements SET status='confirmed' WHERE id=$1",[settlement.id])),/calculation required/);
 const calc={depositHeldVnd:0,outstandingDebtVnd:0,utilityChargesVnd:0,depositAppliedVnd:0,refundVnd:0,remainingPayableVnd:0};
 await actor(ids.admin,tx=>tx.query("UPDATE settlements SET calculation_snapshot=$1::jsonb,status='confirmed' WHERE id=$2",[JSON.stringify(calc),settlement.id]));
 await denied(()=>actor(ids.admin,tx=>tx.query('DELETE FROM settlements WHERE id=$1',[settlement.id])),/settlement immutable/);
 await denied(()=>actor(ids.admin,tx=>tx.query('UPDATE settlements SET move_out_on=current_date+1 WHERE id=$1',[settlement.id])),/settlement immutable/);
 });

 const result={engine:realUrl?'PostgreSQL 16 isolated container':'PGlite PostgreSQL WASM',realPostgreSQL:!!realUrl,tests:outcomes,total:outcomes.length,passed:outcomes.filter(x=>x.status==='PASS').length};
 if(process.env.HKDN_INTERNAL_TEST_RESULTS)writeFileSync(process.env.HKDN_INTERNAL_TEST_RESULTS,JSON.stringify(result,null,2));
 console.log(JSON.stringify({total:result.total,passed:result.passed}));
 if(result.passed!==result.total)process.exitCode=1;
})().catch(e=>{console.error('SETUP ERROR',e.message,e.query?.slice(0,400));process.exitCode=1;}).finally(()=>db.close());
