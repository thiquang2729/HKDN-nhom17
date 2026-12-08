import { z } from 'zod';
export const email = z.string().trim().toLowerCase().email('Email không hợp lệ.').max(254);
export const name = z.string().trim().min(2, 'Họ tên cần ít nhất 2 ký tự.').max(120);
export const password = z.string().min(12, 'Mật khẩu cần ít nhất 12 ký tự.').max(128);
export const phone = z.string().trim().regex(/^[0-9+() .-]{8,24}$/, 'Số điện thoại không hợp lệ.').or(z.literal(''));
export const uuid = z.string().uuid();
export const roles = ['manager', 'landlord'] as const;
export const residentInput = z.object({displayName:name,email,phone:phone.optional(),password,
  nationalId:z.string().trim().regex(/^[0-9 -]{9,15}$/).refine(v=>/^\d{9,12}$/.test(v.replace(/[ -]/g,'')), 'CCCD/CMND cần 9 đến 12 chữ số.')}).strict();
export const roomInput = z.object({code:z.string().trim().min(1).max(32),floor:z.number().int().min(0).max(100),roomType:z.string().trim().min(1).max(80).default('Căn hộ'),areaSqm:z.number().positive().max(10000).nullable().optional(),capacity:z.number().int().min(1).max(100).default(1),rentAmountVnd:z.number().int().min(0).max(9e12),requiredDepositVnd:z.number().int().min(0).max(9e12),operationalStatus:z.enum(['available','maintenance']).optional()}).strict();
const date = z.string().regex(/^\d{4}-\d{2}-\d{2}$/).refine(v=>{const d=new Date(v+'T00:00:00Z');return !isNaN(+d)&&d.toISOString().slice(0,10)===v;},'Ngày không hợp lệ.');
export const leaseShape = {startsOn:date,endsOn:date};
export const leaseInput = z.object({...leaseShape,residentId:uuid}).strict().refine(v=>v.endsOn>v.startsOn,'Ngày kết thúc phải sau ngày bắt đầu.');
export const newRenterInput = residentInput.extend(leaseShape).refine(v=>v.endsOn>v.startsOn,'Ngày kết thúc phải sau ngày bắt đầu.');
export const contractServiceBundleItem = z.object({serviceId:uuid,quantity:z.number().int().min(1).max(100)}).strict();
export const contractInput = z.object({roomId:uuid,residentId:uuid,...leaseShape,services:z.array(contractServiceBundleItem).max(50).optional()}).strict().refine(v=>v.endsOn>v.startsOn,'Ngày kết thúc phải sau ngày bắt đầu.');
