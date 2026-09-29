export type VerifiedTenantContext = {
  userId: string;
  tenantId: string;
  permissionCodes: readonly string[];
  correlationId: string;
};
