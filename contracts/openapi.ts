export interface paths {
    "/auth/sessions": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * createSession
         * @description Server validates role and resource ownership from the verified session.
         */
        post: operations["createSession"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/auth/refresh": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * refreshSession
         * @description Server validates role and resource ownership from the verified session.
         */
        post: operations["refreshSession"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/auth/sessions/current": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post?: never;
        /**
         * logout
         * @description Server validates role and resource ownership from the verified session.
         */
        delete: operations["logout"];
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/auth/registrations": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * registerInvitedResident
         * @description Creates only invited resident. No role/user/status/tenant input; verification and legitimate resident binding required before business access.
         */
        post: operations["registerInvitedResident"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/auth/contact-verification-challenges": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * requestContactChallenge
         * @description Server validates role and resource ownership from the verified session.
         */
        post: operations["requestContactChallenge"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/auth/contact-verifications": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * completeContactVerification
         * @description Server validates role and resource ownership from the verified session.
         */
        post: operations["completeContactVerification"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/me": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * getCurrentAccount
         * @description Server validates role and resource ownership from the verified session.
         */
        get: operations["getCurrentAccount"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/me/profile": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * getOwnResidentProfile
         * @description Server validates role and resource ownership from the verified session.
         */
        get: operations["getOwnResidentProfile"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        /**
         * updateOwnResidentProfile
         * @description Whitelist own profile fields only. Contact changes require verification; no role/status/room/contract/payment or identity snapshot changes.
         */
        patch: operations["updateOwnResidentProfile"];
        trace?: never;
    };
    "/accounts": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * listAccounts
         * @description Admin: all. Manager: resident accounts and own account only; no credential hashes. Ticket assignee directory is separate.
         */
        get: operations["listAccounts"];
        put?: never;
        /**
         * createAccount
         * @description Admin may create admin/manager/resident. Manager may create resident only; reject role escalation at server and DB command.
         */
        post: operations["createAccount"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/accounts/{id}/role": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        /**
         * setAccountRole
         * @description Server validates role and resource ownership from the verified session.
         */
        patch: operations["setAccountRole"];
        trace?: never;
    };
    "/accounts/{id}/status": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        /**
         * setAccountStatus
         * @description Server validates role and resource ownership from the verified session.
         */
        patch: operations["setAccountStatus"];
        trace?: never;
    };
    "/property": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * getProperty
         * @description Server validates role and resource ownership from the verified session.
         */
        get: operations["getProperty"];
        /**
         * initializeSingleProperty
         * @description Create or replace the singleton configuration id=1; cannot create a second property.
         */
        put: operations["initializeSingleProperty"];
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        /**
         * configureSingleProperty
         * @description Server validates role and resource ownership from the verified session.
         */
        patch: operations["configureSingleProperty"];
        trace?: never;
    };
    "/floors": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * listFloor
         * @description Server validates role and resource ownership from the verified session.
         */
        get: operations["listFloor"];
        put?: never;
        /**
         * createFloor
         * @description Server validates role and resource ownership from the verified session.
         */
        post: operations["createFloor"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/floors/{id}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * getFloor
         * @description Server validates role and resource ownership from the verified session.
         */
        get: operations["getFloor"];
        put?: never;
        post?: never;
        /**
         * deleteFloor
         * @description Reject deletion of records referenced by contracts, evidence or financial history. Never cascade around manager contract restrictions.
         */
        delete: operations["deleteFloor"];
        options?: never;
        head?: never;
        /**
         * updateFloor
         * @description Server validates role and resource ownership from the verified session.
         */
        patch: operations["updateFloor"];
        trace?: never;
    };
    "/rooms": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * listRoom
         * @description Server validates role and resource ownership from the verified session.
         */
        get: operations["listRoom"];
        put?: never;
        /**
         * createRoom
         * @description Server validates role and resource ownership from the verified session.
         */
        post: operations["createRoom"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/rooms/{id}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * getRoom
         * @description Server validates role and resource ownership from the verified session.
         */
        get: operations["getRoom"];
        put?: never;
        post?: never;
        /**
         * deleteRoom
         * @description Reject deletion of records referenced by contracts, evidence or financial history. Never cascade around manager contract restrictions.
         */
        delete: operations["deleteRoom"];
        options?: never;
        head?: never;
        /**
         * updateRoom
         * @description Server validates role and resource ownership from the verified session.
         */
        patch: operations["updateRoom"];
        trace?: never;
    };
    "/vehicles": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * listVehicle
         * @description Server validates role and resource ownership from the verified session.
         */
        get: operations["listVehicle"];
        put?: never;
        /**
         * createVehicle
         * @description Server validates role and resource ownership from the verified session.
         */
        post: operations["createVehicle"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/vehicles/{id}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * getVehicle
         * @description Server validates role and resource ownership from the verified session.
         */
        get: operations["getVehicle"];
        put?: never;
        post?: never;
        /**
         * deleteVehicle
         * @description Reject deletion of records referenced by contracts, evidence or financial history. Never cascade around manager contract restrictions.
         */
        delete: operations["deleteVehicle"];
        options?: never;
        head?: never;
        /**
         * updateVehicle
         * @description Server validates role and resource ownership from the verified session.
         */
        patch: operations["updateVehicle"];
        trace?: never;
    };
    "/tariffs": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * listTariffPlan
         * @description Server validates role and resource ownership from the verified session.
         */
        get: operations["listTariffPlan"];
        put?: never;
        /**
         * createTariffPlan
         * @description Server validates role and resource ownership from the verified session.
         */
        post: operations["createTariffPlan"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/tariffs/{id}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * getTariffPlan
         * @description Server validates role and resource ownership from the verified session.
         */
        get: operations["getTariffPlan"];
        put?: never;
        post?: never;
        /**
         * deleteTariffPlan
         * @description Reject deletion of records referenced by contracts, evidence or financial history. Never cascade around manager contract restrictions.
         */
        delete: operations["deleteTariffPlan"];
        options?: never;
        head?: never;
        /**
         * updateTariffPlan
         * @description Server validates role and resource ownership from the verified session.
         */
        patch: operations["updateTariffPlan"];
        trace?: never;
    };
    "/tariff-tiers": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * listTariffTier
         * @description Server validates role and resource ownership from the verified session.
         */
        get: operations["listTariffTier"];
        put?: never;
        /**
         * createTariffTier
         * @description Server validates role and resource ownership from the verified session.
         */
        post: operations["createTariffTier"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/tariff-tiers/{id}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * getTariffTier
         * @description Server validates role and resource ownership from the verified session.
         */
        get: operations["getTariffTier"];
        put?: never;
        post?: never;
        /**
         * deleteTariffTier
         * @description Reject deletion of records referenced by contracts, evidence or financial history. Never cascade around manager contract restrictions.
         */
        delete: operations["deleteTariffTier"];
        options?: never;
        head?: never;
        /**
         * updateTariffTier
         * @description Server validates role and resource ownership from the verified session.
         */
        patch: operations["updateTariffTier"];
        trace?: never;
    };
    "/services": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * listService
         * @description Server validates role and resource ownership from the verified session.
         */
        get: operations["listService"];
        put?: never;
        /**
         * createService
         * @description Server validates role and resource ownership from the verified session.
         */
        post: operations["createService"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/services/{id}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * getService
         * @description Server validates role and resource ownership from the verified session.
         */
        get: operations["getService"];
        put?: never;
        post?: never;
        /**
         * deleteService
         * @description Reject deletion of records referenced by contracts, evidence or financial history. Never cascade around manager contract restrictions.
         */
        delete: operations["deleteService"];
        options?: never;
        head?: never;
        /**
         * updateService
         * @description Server validates role and resource ownership from the verified session.
         */
        patch: operations["updateService"];
        trace?: never;
    };
    "/service-rates": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * listServiceRate
         * @description Server validates role and resource ownership from the verified session.
         */
        get: operations["listServiceRate"];
        put?: never;
        /**
         * createServiceRate
         * @description Server validates role and resource ownership from the verified session.
         */
        post: operations["createServiceRate"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/service-rates/{id}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * getServiceRate
         * @description Server validates role and resource ownership from the verified session.
         */
        get: operations["getServiceRate"];
        put?: never;
        post?: never;
        /**
         * deleteServiceRate
         * @description Reject deletion of records referenced by contracts, evidence or financial history. Never cascade around manager contract restrictions.
         */
        delete: operations["deleteServiceRate"];
        options?: never;
        head?: never;
        /**
         * updateServiceRate
         * @description Server validates role and resource ownership from the verified session.
         */
        patch: operations["updateServiceRate"];
        trace?: never;
    };
    "/billing-periods": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * listBillingPeriod
         * @description Server validates role and resource ownership from the verified session.
         */
        get: operations["listBillingPeriod"];
        put?: never;
        /**
         * createBillingPeriod
         * @description Server validates role and resource ownership from the verified session.
         */
        post: operations["createBillingPeriod"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/billing-periods/{id}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * getBillingPeriod
         * @description Server validates role and resource ownership from the verified session.
         */
        get: operations["getBillingPeriod"];
        put?: never;
        post?: never;
        /**
         * deleteBillingPeriod
         * @description Reject deletion of records referenced by contracts, evidence or financial history. Never cascade around manager contract restrictions.
         */
        delete: operations["deleteBillingPeriod"];
        options?: never;
        head?: never;
        /**
         * updateBillingPeriod
         * @description Server validates role and resource ownership from the verified session.
         */
        patch: operations["updateBillingPeriod"];
        trace?: never;
    };
    "/ticket-categories": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * listTicketCategory
         * @description Server validates role and resource ownership from the verified session.
         */
        get: operations["listTicketCategory"];
        put?: never;
        /**
         * createTicketCategory
         * @description Server validates role and resource ownership from the verified session.
         */
        post: operations["createTicketCategory"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/ticket-categories/{id}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * getTicketCategory
         * @description Server validates role and resource ownership from the verified session.
         */
        get: operations["getTicketCategory"];
        put?: never;
        post?: never;
        /**
         * deleteTicketCategory
         * @description Reject deletion of records referenced by contracts, evidence or financial history. Never cascade around manager contract restrictions.
         */
        delete: operations["deleteTicketCategory"];
        options?: never;
        head?: never;
        /**
         * updateTicketCategory
         * @description Server validates role and resource ownership from the verified session.
         */
        patch: operations["updateTicketCategory"];
        trace?: never;
    };
    "/room-matrix": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * getRoomMatrix
         * @description Operational rooms only; inactive rooms excluded. displayStatus precedence: maintenance, expiring, occupied, reserved, vacant. Detailed resident/billing data is fetched through authorized room/contract/invoice endpoints. An expired unreleased contract stays held (isContractOverdue=true); an active future lease is reserved. Query filters never extend role/resource scope.
         */
        get: operations["getRoomMatrix"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/residents": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * listResidents
         * @description Server validates role and resource ownership from the verified session.
         */
        get: operations["listResidents"];
        put?: never;
        /**
         * createResident
         * @description Server validates role and resource ownership from the verified session.
         */
        post: operations["createResident"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/residents/{id}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * getResident
         * @description Admin/manager operations; resident only own profile. Return authorized fields, no encrypted private columns or lookup hashes.
         */
        get: operations["getResident"];
        put?: never;
        post?: never;
        /**
         * deleteUnreferencedResident
         * @description No cascade; referenced contracts/finance block deletion.
         */
        delete: operations["deleteUnreferencedResident"];
        options?: never;
        head?: never;
        /**
         * updateResidentRecord
         * @description Server validates role and resource ownership from the verified session.
         */
        patch: operations["updateResidentRecord"];
        trace?: never;
    };
    "/reservations": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * listReservations
         * @description Server validates role and resource ownership from the verified session.
         */
        get: operations["listReservations"];
        put?: never;
        /**
         * createReservation
         * @description Server validates role and resource ownership from the verified session.
         */
        post: operations["createReservation"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/reservations/{id}/confirmations": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * confirmReservationDeposit
         * @description Server validates role and resource ownership from the verified session.
         */
        post: operations["confirmReservationDeposit"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/reservations/{id}/cancellations": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * cancelReservation
         * @description Server validates role and resource ownership from the verified session.
         */
        post: operations["cancelReservation"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/contracts": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * listContracts
         * @description Admin/manager list operational contracts; resident only own contract participation, including permitted history.
         */
        get: operations["listContracts"];
        put?: never;
        /**
         * createContractBundle
         * @description Atomic draft plus participants/services. Exactly one primary payer required before activation. Manager may only add bundle during creation transaction; cannot append/edit saved contract.
         */
        post: operations["createContractBundle"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/contracts/{id}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * getContract
         * @description Server validates role and resource ownership from the verified session.
         */
        get: operations["getContract"];
        put?: never;
        post?: never;
        /**
         * deleteUnreferencedDraftContract
         * @description Admin-only; reject linked finance/history; no destructive cascade.
         */
        delete: operations["deleteUnreferencedDraftContract"];
        options?: never;
        head?: never;
        /**
         * updateContract
         * @description Server validates role and resource ownership from the verified session.
         */
        patch: operations["updateContract"];
        trace?: never;
    };
    "/contracts/{id}/pdf": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * getContractPdf
         * @description Server validates role and resource ownership from the verified session.
         */
        get: operations["getContractPdf"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/contracts/{id}/activations": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * activateContract
         * @description Server validates role and resource ownership from the verified session.
         */
        post: operations["activateContract"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/contracts/{id}/renewals": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * renewContract
         * @description Server validates role and resource ownership from the verified session.
         */
        post: operations["renewContract"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/contracts/{id}/terminations": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * terminateContract
         * @description Server validates role and resource ownership from the verified session.
         */
        post: operations["terminateContract"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/contracts/{id}/deposits": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * recordContractDeposit
         * @description Server validates role and resource ownership from the verified session.
         */
        post: operations["recordContractDeposit"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/settlements": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * prepareSettlement
         * @description Server validates role and resource ownership from the verified session.
         */
        post: operations["prepareSettlement"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/settlements/{id}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * getSettlement
         * @description Server validates role and resource ownership from the verified session.
         */
        get: operations["getSettlement"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/settlements/{id}/confirmations": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * confirmSettlement
         * @description Server validates role and resource ownership from the verified session.
         */
        post: operations["confirmSettlement"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/manual-readings": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * listManualReadings
         * @description Server validates role and resource ownership from the verified session.
         */
        get: operations["listManualReadings"];
        put?: never;
        /**
         * recordManualReading
         * @description Server validates role and resource ownership from the verified session.
         */
        post: operations["recordManualReading"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/manual-readings/{id}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * getManualReading
         * @description Operator correction view. Resident evidence is composed through authorized invoice lines, not this operational endpoint.
         */
        get: operations["getManualReading"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        /**
         * correctUnusedManualReading
         * @description Only while not referenced by invoice/settlement; no silent meter reset or IoT fallback.
         */
        patch: operations["correctUnusedManualReading"];
        trace?: never;
    };
    "/invoice-batches": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * issueInvoiceBatch
         * @description Server validates role and resource ownership from the verified session.
         */
        post: operations["issueInvoiceBatch"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/invoice-batches/{id}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * getInvoiceBatch
         * @description Server validates role and resource ownership from the verified session.
         */
        get: operations["getInvoiceBatch"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/invoices": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * listInvoices
         * @description Resident own invoices only. Manager operational records; never include financial-report aggregates in pagination metadata.
         */
        get: operations["listInvoices"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/invoices/{id}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * getInvoice
         * @description Server validates role and resource ownership from the verified session.
         */
        get: operations["getInvoice"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/invoices/{id}/lines": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * listInvoiceLines
         * @description Server validates role and resource ownership from the verified session.
         */
        get: operations["listInvoiceLines"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/invoices/{id}/pdf": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * downloadInvoicePdf
         * @description Server validates role and resource ownership from the verified session.
         */
        get: operations["downloadInvoicePdf"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/invoices/{id}/voids": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * voidUnpaidInvoice
         * @description Server validates role and resource ownership from the verified session.
         */
        post: operations["voidUnpaidInvoice"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/invoices/{id}/manual-payments": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * recordManualPayment
         * @description Atomic payment/allocation/excess/cash receipt; actor fixed by session. Same idempotency key returns original outcome. Reject stale version or already-paid/void invoice.
         */
        post: operations["recordManualPayment"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/invoices/{id}/payments": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * listInvoicePayments
         * @description Server validates role and resource ownership from the verified session.
         */
        get: operations["listInvoicePayments"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/debts": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * listDebts
         * @description Operational debts for admin/manager; resident own only. Prior debt belongs to original invoice; no duplicate principal.
         */
        get: operations["listDebts"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/debts/reminders": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * sendDebtReminders
         * @description Server validates role and resource ownership from the verified session.
         */
        post: operations["sendDebtReminders"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/payment-exceptions": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * listPaymentExceptions
         * @description Server validates role and resource ownership from the verified session.
         */
        get: operations["listPaymentExceptions"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/payment-exceptions/{id}/resolutions": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * resolvePaymentException
         * @description Admin decision with evidence/compensating records as applicable; no auto credit/deposit.
         */
        post: operations["resolvePaymentException"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/cash-ledger": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * listCashLedger
         * @description Server validates role and resource ownership from the verified session.
         */
        get: operations["listCashLedger"];
        put?: never;
        /**
         * recordCashEntry
         * @description Server validates role and resource ownership from the verified session.
         */
        post: operations["recordCashEntry"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/reports/monthly": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * getMonthlyFinancialReport
         * @description Server validates role and resource ownership from the verified session.
         */
        get: operations["getMonthlyFinancialReport"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/reports/occupancy": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * getOccupancyReport
         * @description Server validates role and resource ownership from the verified session.
         */
        get: operations["getOccupancyReport"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/export-jobs": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * requestRestrictedExport
         * @description Server validates role and resource ownership from the verified session.
         */
        post: operations["requestRestrictedExport"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/export-jobs/{id}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * getRestrictedExport
         * @description Server validates role and resource ownership from the verified session.
         */
        get: operations["getRestrictedExport"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/audit-events": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * listAuditEvents
         * @description Server validates role and resource ownership from the verified session.
         */
        get: operations["listAuditEvents"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/tickets": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * listTickets
         * @description Server validates role and resource ownership from the verified session.
         */
        get: operations["listTickets"];
        put?: never;
        /**
         * createTicket
         * @description Resident reporter and room derived/validated from session and current contract. No arbitrary reporter/assignee binding.
         */
        post: operations["createTicket"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/tickets/{id}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * getTicket
         * @description Server validates role and resource ownership from the verified session.
         */
        get: operations["getTicket"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/tickets/{id}/transitions": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * transitionTicket
         * @description Operator progress/cancellation only. completed/reopened and rating/feedback belong to the reporting resident acceptance endpoint, never an operator-supplied review.
         */
        post: operations["transitionTicket"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/tickets/{id}/acceptance": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * acceptOrReopenOwnTicket
         * @description Server validates role and resource ownership from the verified session.
         */
        post: operations["acceptOrReopenOwnTicket"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/tickets/{id}/costs": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * recordTicketCost
         * @description Server validates role and resource ownership from the verified session.
         */
        post: operations["recordTicketCost"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/tickets/{id}/work-logs": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * listTicketWorkLogs
         * @description Server validates role and resource ownership from the verified session.
         */
        get: operations["listTicketWorkLogs"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/ticket-assignees": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * listAssignableOperators
         * @description Return only id/displayName of active admin/manager assignees, not account management data.
         */
        get: operations["listAssignableOperators"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/notices": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * listNotices
         * @description Server validates role and resource ownership from the verified session.
         */
        get: operations["listNotices"];
        put?: never;
        /**
         * createNotice
         * @description Server validates role and resource ownership from the verified session.
         */
        post: operations["createNotice"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/notices/{id}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * getNotice
         * @description Server validates role and resource ownership from the verified session.
         */
        get: operations["getNotice"];
        put?: never;
        post?: never;
        /**
         * deleteDraftNotice
         * @description Delete only draft without retained links; published notices use withdrawal/history.
         */
        delete: operations["deleteDraftNotice"];
        options?: never;
        head?: never;
        /**
         * reviseNotice
         * @description Server validates role and resource ownership from the verified session.
         */
        patch: operations["reviseNotice"];
        trace?: never;
    };
    "/notices/{id}/publications": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * publishNotice
         * @description Server validates role and resource ownership from the verified session.
         */
        post: operations["publishNotice"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/notices/{id}/withdrawals": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * withdrawNotice
         * @description Server validates role and resource ownership from the verified session.
         */
        post: operations["withdrawNotice"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/notifications": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * listOwnNotifications
         * @description Server validates role and resource ownership from the verified session.
         */
        get: operations["listOwnNotifications"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/notifications/{id}/read": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * markOwnNotificationRead
         * @description Server validates role and resource ownership from the verified session.
         */
        post: operations["markOwnNotificationRead"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/files": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * requestUpload
         * @description Admin may upload all purposes. Manager cannot upload financial_report/residency_export. Resident only profile_photo/ticket_image/ticket_video. Validate MIME/size/checksum before available.
         */
        post: operations["requestUpload"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/files/{id}/completions": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * completeUpload
         * @description Owner-bound upload completion; server checks object bytes/size/hash/MIME and scans before available. Inspect video duration server-side before creating ticket_media; never trust a client duration or mark file available solely on this request.
         */
        post: operations["completeUpload"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/files/{id}/download": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * authorizeFileDownload
         * @description Resource/purpose authorization every time. financial_report/residency_export admin-only even if uploader/URL is known.
         */
        get: operations["authorizeFileDownload"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/me/account": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * getOwnAccount
         * @description Server validates role and resource ownership from the verified session.
         */
        get: operations["getOwnAccount"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        /**
         * updateOwnAccount
         * @description All three active roles may update own display name only. User ID, role/status, contact and password are not accepted here.
         */
        patch: operations["updateOwnAccount"];
        trace?: never;
    };
    "/me/password": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * changeOwnPassword
         * @description Verify current password through private Identity pool; replace hash and revoke other refresh sessions. Never accept target user ID or role.
         */
        post: operations["changeOwnPassword"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/me/contact-change-challenges": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * requestOwnContactChange
         * @description Authenticated actor-bound challenge, purpose=contact_change, targets the session account. Public verification challenges cannot change account contact.
         */
        post: operations["requestOwnContactChange"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/me/contact-changes": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * completeOwnContactChange
         * @description Require challenge owner=session actor, purpose=contact_change, unexpired/single-use/code hash. Enforce unique contact, supersede old challenges, revoke other sessions and audit; no body user ID or role.
         */
        post: operations["completeOwnContactChange"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/accounts/{id}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * getAccount
         * @description Admin any account; manager only resident accounts or own account, using account_directory. No password/token hash.
         */
        get: operations["getAccount"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
}
export type webhooks = Record<string, never>;
export interface components {
    schemas: {
        /** @enum {string} */
        AppRole: "admin" | "manager" | "resident";
        /** @enum {string} */
        AccountStatus: "invited" | "active" | "suspended" | "disabled";
        /** @enum {string} */
        RoomStatus: "available" | "maintenance" | "inactive";
        /** @enum {string} */
        ReservationStatus: "draft" | "confirmed" | "expired" | "cancelled" | "converted";
        /** @enum {string} */
        ContractStatus: "draft" | "pending_deposit" | "active" | "expiring" | "expired" | "settling" | "terminated" | "cancelled";
        /** @enum {string} */
        UtilityType: "electricity" | "water";
        /** @enum {string} */
        ReadingPurpose: "period_close" | "move_out";
        /** @enum {string} */
        InvoiceStatus: "draft" | "issued" | "partially_paid" | "paid" | "overdue" | "void";
        /** @enum {string} */
        PaymentChannel: "cash" | "bank_manual";
        /** @enum {string} */
        TicketStatus: "new" | "assigned" | "in_progress" | "awaiting_acceptance" | "reopened" | "completed" | "cancelled";
        /** @enum {string} */
        NoticeStatus: "draft" | "published" | "withdrawn";
        /** @enum {string} */
        FilePurpose: "identity_document" | "profile_photo" | "meter_photo" | "contract_pdf" | "invoice_pdf" | "payment_evidence" | "ticket_image" | "ticket_video" | "notice_attachment" | "residency_export" | "financial_report";
        Problem: {
            type?: string;
            title: string;
            status: number;
            code: string;
            /** Format: uuid */
            requestId: string;
            detail?: string;
        };
        Pagination: {
            nextCursor?: string | null;
            hasMore: boolean;
        };
        ReasonInput: {
            reason: string;
        };
        AccountCreate: {
            role: components["schemas"]["AppRole"];
            /** Format: email */
            email?: string;
            phone?: string;
            displayName: string;
            password: string;
        } | unknown | unknown;
        RegistrationInput: {
            /** Format: email */
            email?: string;
            phone?: string;
            displayName: string;
            password: string;
        } | unknown | unknown;
        LoginInput: {
            contact: string;
            password: string;
        };
        /** @description Initial verification at public route must match existing invited/unverified account contact. Contact changes use authenticated /me routes and a different challenge purpose; no account/user/role binding from request body. */
        ContactChallengeInput: {
            /** @enum {string} */
            channel: "email" | "sms";
            contact: string;
        };
        ContactVerificationInput: {
            /** Format: uuid */
            challengeId: string;
            code: string;
        };
        RolePatch: {
            role: components["schemas"]["AppRole"];
        };
        AccountStatusPatch: {
            status: components["schemas"]["AccountStatus"];
        };
        ResidentProfilePatch: {
            fullName?: string;
            /** Format: date */
            birthDate?: string;
            gender?: string;
            contactAddress?: string;
            /** Format: uuid */
            profilePhotoFileId?: string;
        };
        ResidentCreate: {
            verifiedContact: string;
            fullName: string;
            /** Format: date */
            birthDate?: string;
            gender?: string;
            contactAddress?: string;
            nationalId?: string;
            /** Format: uuid */
            identityFrontFileId?: string;
            /** Format: uuid */
            identityBackFileId?: string;
        };
        ResidentPatch: {
            fullName?: string;
            /** Format: date */
            birthDate?: string;
            gender?: string;
            contactAddress?: string;
            nationalId?: string;
            /** Format: uuid */
            identityFrontFileId?: string;
            /** Format: uuid */
            identityBackFileId?: string;
            /** Format: uuid */
            profilePhotoFileId?: string;
        };
        ContractParticipantInput: {
            /** Format: uuid */
            residentId: string;
            /** @enum {string} */
            participantRole?: "representative" | "co_resident";
            isPrimaryPayer: boolean;
        };
        ContractServiceInput: {
            /** Format: uuid */
            serviceId: string;
            /** Format: date */
            startsOn: string;
            /** Format: date */
            endsOn?: string;
        };
        ContractCreate: {
            /** Format: uuid */
            roomId: string;
            /** Format: uuid */
            reservationId?: string;
            contractNumber: string;
            /** Format: date */
            startsOn: string;
            /** Format: date */
            endsOn: string;
            /** @enum {integer} */
            billingCycleMonths?: 1 | 3 | 6 | 12;
            billingCloseDay?: number;
            /** Format: int64 */
            rentVnd: number;
            /** Format: int64 */
            securityDepositRequiredVnd?: number;
            participants: components["schemas"]["ContractParticipantInput"][];
            services?: components["schemas"]["ContractServiceInput"][];
            terms?: Record<string, never>;
        };
        ContractPatch: {
            /** Format: date */
            startsOn?: string;
            /** Format: date */
            endsOn?: string;
            /** Format: int64 */
            rentVnd?: number;
            /** Format: int64 */
            securityDepositRequiredVnd?: number;
            reason?: string;
        };
        ContractRenewalInput: {
            /** Format: date */
            endsOn: string;
            /** Format: int64 */
            rentVnd?: number;
            reason: string;
        };
        ManualReadingInput: {
            /** Format: uuid */
            roomId: string;
            utility: components["schemas"]["UtilityType"];
            purpose: components["schemas"]["ReadingPurpose"];
            /** Format: uuid */
            billingPeriodId?: string;
            /** Format: uuid */
            contractId?: string;
            /** Format: uuid */
            previousReadingId?: string;
            previousValue: number;
            currentValue: number;
            /** Format: date-time */
            readAt: string;
            /** Format: uuid */
            evidenceFileId: string;
        } & ({
            /** @constant */
            purpose?: "period_close";
        } | {
            /** @constant */
            purpose?: "move_out";
        });
        ManualPaymentInput: {
            channel: components["schemas"]["PaymentChannel"];
            /** Format: int64 */
            amountVnd: number;
            /** Format: date-time */
            receivedAt: string;
            reason: string;
            /** Format: uuid */
            evidenceFileId: string;
            externalReference?: string;
        };
        InvoiceBatchInput: {
            /** Format: uuid */
            billingPeriodId: string;
            roomIds?: string[];
            /** @default false */
            allowPartial: boolean;
        };
        TicketInput: {
            /** Format: uuid */
            roomId: string;
            /** Format: uuid */
            reporterResidentId?: string;
            /** Format: uuid */
            categoryId: string;
            description: string;
            /** @enum {string} */
            urgency?: "low" | "normal" | "high" | "emergency";
            imageFileIds?: string[];
            /** Format: uuid */
            videoFileId?: string;
        };
        TicketTransitionInput: {
            /** @enum {string} */
            toStatus: "assigned" | "in_progress" | "awaiting_acceptance" | "cancelled";
            /** Format: uuid */
            assignedUserId?: string;
            externalTechnicianNote?: string;
            note?: string;
        };
        TicketAcceptanceInput: {
            accepted: boolean;
            rating?: number;
            feedback?: string;
        };
        TicketCostInput: {
            /** Format: uuid */
            contractId?: string;
            /** @enum {string} */
            responsibility: "building" | "resident";
            /** Format: int64 */
            amountVnd: number;
            /** Format: uuid */
            evidenceFileId: string;
        };
        NoticeInput: {
            title: string;
            body: string;
            /** @enum {string} */
            importance?: "normal" | "emergency";
            /** @enum {string} */
            audience: "all_residents" | "selected_residents";
            residentIds?: string[];
            fileIds?: string[];
        };
        UploadInput: {
            purpose: components["schemas"]["FilePurpose"];
            contentType: string;
            byteSize: number;
            sha256: string;
        };
        ExportInput: {
            /** @enum {string} */
            kind: "financial_report" | "residency_export";
            /** Format: date */
            from: string;
            /** Format: date */
            to: string;
            /** Format: uuid */
            roomId?: string;
            templateVersion?: string;
        };
        CashEntryInput: {
            /** @enum {string} */
            direction: "income" | "expense";
            /** Format: int64 */
            amountVnd: number;
            note: string;
            /** Format: uuid */
            evidenceFileId?: string;
        };
        DepositInput: {
            /** @enum {string} */
            kind: "received" | "applied" | "refunded" | "forfeited";
            /** Format: int64 */
            amountVnd: number;
            /** Format: uuid */
            evidenceFileId: string;
        };
        SettlementInput: {
            /** Format: uuid */
            contractId: string;
            /** Format: date */
            moveOutOn: string;
            /** Format: uuid */
            electricityReadingId?: string;
            /** Format: uuid */
            waterReadingId?: string;
        };
        ReservationInput: {
            /** Format: uuid */
            roomId: string;
            /** Format: uuid */
            residentId: string;
            /** Format: int64 */
            bookingDepositVnd: number;
            /** Format: date */
            expectedMoveInOn: string;
            /** Format: date-time */
            holdUntil: string;
        };
        ReservationConfirmation: {
            /** Format: int64 */
            depositReceivedVnd: number;
            /** Format: uuid */
            evidenceFileId: string;
        };
        FinancialReport: {
            /** Format: date */
            from?: string;
            /** Format: date */
            to?: string;
            /** Format: int64 */
            invoicedVnd?: number;
            /** Format: int64 */
            allocatedCollectionsVnd?: number;
            /** Format: int64 */
            receivedVnd?: number;
            /** Format: int64 */
            expenseVnd?: number;
        };
        Download: {
            /** Format: uri */
            url: string;
            /** Format: date-time */
            expiresAt: string;
        };
        Job: {
            /** Format: uuid */
            id: string;
            /** @enum {string} */
            state: "queued" | "running" | "completed" | "completed_with_exceptions" | "failed";
        };
        Session: {
            /** Format: uuid */
            userId: string;
            role: components["schemas"]["AppRole"];
            accessToken: string;
            /** Format: date-time */
            expiresAt: string;
        };
        PropertySettings: {
            id: number;
            name?: string;
            address?: string;
            timezone?: string;
            billingCloseDay?: number;
            dueDays?: number;
            /** Format: date-time */
            updatedAt?: string;
        };
        Floor: {
            /** Format: uuid */
            id: string;
            name?: string;
            sortOrder?: number;
        };
        Room: {
            /** Format: uuid */
            id: string;
            /** Format: uuid */
            floorId?: string;
            code?: string;
            displayName?: string;
            roomType?: string | null;
            areaSqm?: number | null;
            capacity?: number;
            /** Format: int64 */
            listedRentVnd?: number;
            operationalStatus?: components["schemas"]["RoomStatus"];
            /** Format: date-time */
            createdAt?: string;
            /** Format: date-time */
            updatedAt?: string;
        };
        File: {
            /** Format: uuid */
            id: string;
            purpose?: components["schemas"]["FilePurpose"];
            bucket?: string;
            objectKey?: string;
            contentType?: string;
            /** Format: int64 */
            byteSize?: number;
            sha256?: string;
            state?: string;
            /** Format: uuid */
            uploadedByUserId?: string;
            /** Format: date-time */
            createdAt?: string;
        };
        Resident: {
            /** Format: uuid */
            id: string;
            /** Format: uuid */
            userId?: string;
            fullName?: string;
            birthDate?: string | null;
            gender?: string | null;
            contactAddress?: string | null;
            profilePhotoFileId?: string | null;
            /** Format: date-time */
            createdAt?: string;
            /** Format: date-time */
            updatedAt?: string;
            identityDocuments?: components["schemas"]["ResidentDocumentFile"][];
            vehicles?: components["schemas"]["Vehicle"][];
        };
        Vehicle: {
            /** Format: uuid */
            id: string;
            /** Format: uuid */
            residentId?: string;
            plateNumber?: string;
            vehicleType?: string;
            active?: boolean;
        };
        Reservation: {
            /** Format: uuid */
            id: string;
            /** Format: uuid */
            roomId?: string;
            /** Format: uuid */
            residentId?: string;
            status?: components["schemas"]["ReservationStatus"];
            /** Format: int64 */
            bookingDepositVnd?: number;
            /** Format: int64 */
            depositReceivedVnd?: number;
            /** Format: date */
            expectedMoveInOn?: string;
            /** Format: date-time */
            holdUntil?: string;
            evidenceFileId?: string | null;
            /** Format: uuid */
            createdByUserId?: string;
            /** Format: date-time */
            createdAt?: string;
        };
        Contract: {
            /** Format: uuid */
            id: string;
            /** Format: uuid */
            roomId?: string;
            reservationId?: string | null;
            contractNumber?: string;
            status?: components["schemas"]["ContractStatus"];
            /** Format: date */
            startsOn?: string;
            /** Format: date */
            endsOn?: string;
            billingCycleMonths?: number;
            billingCloseDay?: number;
            /** Format: int64 */
            rentVnd?: number;
            /** Format: int64 */
            securityDepositRequiredVnd?: number;
            termsSnapshot?: unknown;
            version?: number;
            /** Format: uuid */
            createdByUserId?: string;
            /** Format: date-time */
            createdAt?: string;
            /** Format: date-time */
            updatedAt?: string;
            participants?: components["schemas"]["ContractParticipant"][];
            services?: components["schemas"]["ContractService"][];
            documents?: components["schemas"]["ContractDocumentFile"][];
        };
        ContractParticipant: {
            /** Format: uuid */
            id: string;
            /** Format: uuid */
            contractId?: string;
            /** Format: uuid */
            residentId?: string;
            participantRole?: string;
            isPrimaryPayer?: boolean;
        };
        ContractDocumentFile: {
            /** Format: uuid */
            id: string;
            /** Format: uuid */
            contractId?: string;
            /** Format: uuid */
            fileId?: string;
            documentType?: string;
        };
        DepositMovement: {
            /** Format: uuid */
            id: string;
            /** Format: uuid */
            contractId?: string;
            kind?: string;
            /** Format: int64 */
            amountVnd?: number;
            /** Format: uuid */
            evidenceFileId?: string;
            /** Format: uuid */
            recordedByUserId?: string;
            /** Format: uuid */
            requestKey?: string;
            /** Format: date-time */
            occurredAt?: string;
        };
        Settlement: {
            /** Format: uuid */
            id: string;
            /** Format: uuid */
            contractId?: string;
            status?: string;
            /** Format: date */
            moveOutOn?: string;
            /** @description Null for an uncalculated draft; mandatory validated object before confirmation. Cross-field totals computed by the settlement module and frozen at confirmation. */
            calculationSnapshot?: components["schemas"]["SettlementCalculation"] | null;
            confirmedByUserId?: string | null;
            confirmedAt?: string | null;
            version?: number;
        };
        BillingPeriod: {
            /** Format: uuid */
            id: string;
            /** Format: date */
            startsOn?: string;
            /** Format: date */
            endsOn?: string;
            /** Format: date */
            dueOn?: string;
            state?: string;
        };
        ManualMeterReading: {
            /** Format: uuid */
            id: string;
            /** Format: uuid */
            roomId?: string;
            utility?: components["schemas"]["UtilityType"];
            purpose?: components["schemas"]["ReadingPurpose"];
            billingPeriodId?: string | null;
            contractId?: string | null;
            previousReadingId?: string | null;
            previousValue?: number;
            currentValue?: number;
            /** Format: date-time */
            readAt?: string;
            /** Format: uuid */
            evidenceFileId?: string;
            /** Format: uuid */
            capturedByUserId?: string;
            /** Format: date-time */
            createdAt?: string;
        };
        TariffPlan: {
            /** Format: uuid */
            id: string;
            utility?: components["schemas"]["UtilityType"];
            name?: string;
            /** @enum {string} */
            pricingMethod?: "fixed" | "tiered";
            /** Format: date */
            validFrom?: string;
            validTo?: string | null;
            version?: number;
        };
        TariffTier: {
            /** Format: uuid */
            id: string;
            /** Format: uuid */
            tariffPlanId?: string;
            position?: number;
            fromQuantity?: number;
            toQuantity?: number | null;
            /** Format: int64 */
            unitPriceVnd?: number;
        };
        Service: {
            /** Format: uuid */
            id: string;
            code?: string;
            name?: string;
            /** @enum {string} */
            billingBasis?: "per_room" | "per_resident" | "per_vehicle";
            active?: boolean;
        };
        ServiceRate: {
            /** Format: uuid */
            id: string;
            /** Format: uuid */
            serviceId?: string;
            /** Format: date */
            validFrom?: string;
            validTo?: string | null;
            /** Format: int64 */
            amountVnd?: number;
        };
        ContractService: {
            /** Format: uuid */
            id: string;
            /** Format: uuid */
            contractId?: string;
            /** Format: uuid */
            serviceId?: string;
            /** Format: date */
            startsOn?: string;
            endsOn?: string | null;
        };
        InvoiceBatch: {
            /** Format: uuid */
            id: string;
            /** Format: uuid */
            billingPeriodId?: string;
            /** Format: uuid */
            requestedByUserId?: string;
            /** Format: uuid */
            requestKey?: string;
            state?: string;
            pendingRoomIds?: unknown;
            /** Format: date-time */
            createdAt?: string;
        };
        Invoice: {
            /** Format: uuid */
            id: string;
            /** Format: uuid */
            contractId?: string;
            /** Format: uuid */
            billingPeriodId?: string;
            batchId?: string | null;
            invoiceNumber?: string;
            status?: components["schemas"]["InvoiceStatus"];
            /** Format: int64 */
            currentTotalVnd?: number;
            /** Format: int64 */
            priorDebtDisplayVnd?: number;
            issuedAt?: string | null;
            /** Format: date */
            dueOn?: string;
            pdfFileId?: string | null;
            version?: number;
            /** Format: date-time */
            createdAt?: string;
            /** Format: int64 */
            paidVnd?: number;
            /** Format: int64 */
            outstandingVnd?: number;
        };
        /** @description Electricity/water lines include meterEvidence and frozen pricingSnapshot. Non-utility lines use null meterEvidence. Only issued/void historical invoices visible to resident; drafts are operator-only. */
        InvoiceLine: {
            /** Format: uuid */
            id: string;
            /** Format: uuid */
            invoiceId?: string;
            /** @enum {string} */
            kind?: "rent" | "electricity" | "water" | "service" | "surcharge" | "settlement";
            description?: string;
            quantity?: number;
            /** Format: int64 */
            unitPriceVnd?: number;
            /** Format: int64 */
            amountVnd?: number;
            manualReadingId?: string | null;
            tariffPlanId?: string | null;
            serviceRateId?: string | null;
            pricingSnapshot?: unknown;
            meterEvidence?: components["schemas"]["MeterEvidence"] | null;
        } & ({
            /** @enum {unknown} */
            kind: "electricity" | "water";
            meterEvidence: components["schemas"]["MeterEvidence"];
            /** Format: uuid */
            manualReadingId: string;
        } | {
            /** @enum {unknown} */
            kind: "rent" | "service" | "surcharge" | "settlement";
            meterEvidence: null;
        });
        Payment: {
            /** Format: uuid */
            id: string;
            /** Format: uuid */
            invoiceId?: string;
            channel?: components["schemas"]["PaymentChannel"];
            /** Format: int64 */
            amountVnd?: number;
            /** Format: date-time */
            receivedAt?: string;
            reason?: string;
            /** Format: uuid */
            evidenceFileId?: string;
            externalReference?: string | null;
            /** Format: uuid */
            confirmedByUserId?: string;
            /** Format: uuid */
            requestKey?: string;
            /** Format: date-time */
            createdAt?: string;
        };
        PaymentException: {
            /** Format: uuid */
            id: string;
            /** Format: uuid */
            paymentId?: string;
            /** Format: int64 */
            excessVnd?: number;
            state?: string;
            resolutionNote?: string | null;
            resolvedByUserId?: string | null;
            resolvedAt?: string | null;
        };
        TicketCategory: {
            /** Format: uuid */
            id: string;
            name?: string;
            active?: boolean;
        };
        Ticket: {
            /** Format: uuid */
            id: string;
            /** Format: uuid */
            roomId?: string;
            reporterResidentId?: string | null;
            /** Format: uuid */
            categoryId?: string;
            assignedUserId?: string | null;
            externalTechnicianNote?: string | null;
            description?: string;
            urgency?: string;
            status?: components["schemas"]["TicketStatus"];
            rating?: number | null;
            feedback?: string | null;
            /** Format: uuid */
            createdByUserId?: string;
            version?: number;
            /** Format: date-time */
            createdAt?: string;
        };
        TicketWorkLog: {
            /** Format: uuid */
            id: string;
            /** Format: uuid */
            ticketId?: string;
            /** Format: uuid */
            actorUserId?: string;
            fromStatus?: components["schemas"]["TicketStatus"] | null;
            toStatus?: components["schemas"]["TicketStatus"];
            note?: string | null;
            /** Format: date-time */
            occurredAt?: string;
        };
        TicketCost: {
            /** Format: uuid */
            id: string;
            /** Format: uuid */
            ticketId?: string;
            contractId?: string | null;
            responsibility?: string;
            /** Format: int64 */
            amountVnd?: number;
            /** Format: uuid */
            evidenceFileId?: string;
            /** Format: uuid */
            recordedByUserId?: string;
            /** Format: uuid */
            requestKey?: string;
            /** Format: date-time */
            createdAt?: string;
        };
        CashLedgerEntry: {
            /** Format: uuid */
            id: string;
            direction?: string;
            /** Format: int64 */
            amountVnd?: number;
            paymentId?: string | null;
            ticketCostId?: string | null;
            category?: string;
            note?: string | null;
            evidenceFileId?: string | null;
            /** Format: uuid */
            requestKey?: string;
            /** Format: uuid */
            recordedByUserId?: string;
            /** Format: date-time */
            occurredAt?: string;
        };
        Notice: {
            /** Format: uuid */
            id: string;
            title?: string;
            body?: string;
            importance?: string;
            audience?: string;
            status?: components["schemas"]["NoticeStatus"];
            /** Format: uuid */
            authorUserId?: string;
            publishedAt?: string | null;
            version?: number;
            /** Format: date-time */
            createdAt?: string;
        };
        Notification: {
            /** Format: uuid */
            id: string;
            /** Format: uuid */
            recipientUserId?: string;
            category?: string;
            title?: string;
            body?: string;
            dedupKey?: string;
            readAt?: string | null;
            /** Format: date-time */
            createdAt?: string;
        };
        ExportJob: {
            /** Format: uuid */
            id: string;
            kind?: string;
            /** Format: uuid */
            requestedByUserId?: string;
            filters?: unknown;
            state?: string;
            fileId?: string | null;
            /** Format: uuid */
            requestKey?: string;
            /** Format: date-time */
            createdAt?: string;
        };
        AuditEvent: {
            /** Format: uuid */
            id: string;
            actorUserId?: string | null;
            actorRole?: components["schemas"]["AppRole"] | null;
            action?: string;
            targetType?: string;
            targetId?: string | null;
            result?: string;
            /** Format: uuid */
            requestId?: string;
            metadata?: unknown;
            /** Format: date-time */
            occurredAt?: string;
        };
        Account: {
            /** Format: uuid */
            id: string;
            role?: components["schemas"]["AppRole"];
            status?: components["schemas"]["AccountStatus"];
            email?: string | null;
            phone?: string | null;
            displayName?: string;
            emailVerifiedAt?: string | null;
            phoneVerifiedAt?: string | null;
            /** Format: date-time */
            createdAt?: string;
            /** Format: date-time */
            updatedAt?: string;
        };
        PropertySettingsInput: {
            name?: string;
            address?: string;
            timezone?: string;
            billingCloseDay?: number;
            dueDays?: number;
        };
        FloorInput: {
            name?: string;
            sortOrder?: number;
        };
        RoomInput: {
            /** Format: uuid */
            floorId?: string;
            code?: string;
            displayName?: string;
            roomType?: string | null;
            areaSqm?: number | null;
            capacity?: number;
            /** Format: int64 */
            listedRentVnd?: number;
            operationalStatus?: components["schemas"]["RoomStatus"];
        };
        VehicleInput: {
            /** Format: uuid */
            residentId?: string;
            plateNumber?: string;
            vehicleType?: string;
            active?: boolean;
        };
        TariffPlanInput: {
            utility?: components["schemas"]["UtilityType"];
            name?: string;
            /** @enum {string} */
            pricingMethod?: "fixed" | "tiered";
            /** Format: date */
            validFrom?: string;
            validTo?: string | null;
        };
        TariffTierInput: {
            /** Format: uuid */
            tariffPlanId?: string;
            position?: number;
            fromQuantity?: number;
            toQuantity?: number | null;
            /** Format: int64 */
            unitPriceVnd?: number;
        };
        ServiceInput: {
            code?: string;
            name?: string;
            /** @enum {string} */
            billingBasis?: "per_room" | "per_resident" | "per_vehicle";
            active?: boolean;
        };
        ServiceRateInput: {
            /** Format: uuid */
            serviceId?: string;
            /** Format: date */
            validFrom?: string;
            validTo?: string | null;
            /** Format: int64 */
            amountVnd?: number;
        };
        BillingPeriodInput: {
            /** Format: date */
            startsOn?: string;
            /** Format: date */
            endsOn?: string;
            /** Format: date */
            dueOn?: string;
        };
        TicketCategoryInput: {
            name?: string;
            active?: boolean;
        };
        FloorCreateInput: {
            name: string;
            sortOrder: number;
        };
        RoomCreateInput: {
            /** Format: uuid */
            floorId: string;
            code: string;
            displayName: string;
            roomType?: string | null;
            areaSqm?: number | null;
            capacity?: number;
            /** Format: int64 */
            listedRentVnd?: number;
            operationalStatus?: components["schemas"]["RoomStatus"];
        };
        VehicleCreateInput: {
            /** Format: uuid */
            residentId: string;
            plateNumber: string;
            vehicleType: string;
            active?: boolean;
        };
        TariffPlanCreateInput: {
            utility: components["schemas"]["UtilityType"];
            name: string;
            /** @enum {string} */
            pricingMethod: "fixed" | "tiered";
            /** Format: date */
            validFrom: string;
            validTo?: string | null;
        };
        TariffTierCreateInput: {
            /** Format: uuid */
            tariffPlanId: string;
            position: number;
            fromQuantity: number;
            toQuantity?: number | null;
            /** Format: int64 */
            unitPriceVnd: number;
        };
        ServiceCreateInput: {
            code: string;
            name: string;
            /** @enum {string} */
            billingBasis: "per_room" | "per_resident" | "per_vehicle";
            active?: boolean;
        };
        ServiceRateCreateInput: {
            /** Format: uuid */
            serviceId: string;
            /** Format: date */
            validFrom: string;
            validTo?: string | null;
            /** Format: int64 */
            amountVnd: number;
        };
        BillingPeriodCreateInput: {
            /** Format: date */
            startsOn: string;
            /** Format: date */
            endsOn: string;
            /** Format: date */
            dueOn: string;
        };
        TicketCategoryCreateInput: {
            name: string;
            active?: boolean;
        };
        PropertyInitializationInput: {
            name: string;
            address: string;
            timezone?: string;
            billingCloseDay?: number;
            dueDays?: number;
        };
        OccupancyReport: {
            totalRooms?: number;
            occupiedRooms?: number;
            occupancyRate?: number;
        };
        TicketAssignee: {
            /** Format: uuid */
            id: string;
            displayName: string;
        };
        RoomMatrixItem: {
            /** Format: uuid */
            id: string;
            /** Format: uuid */
            floorId: string;
            code: string;
            displayName: string;
            /** @enum {string} */
            displayStatus: "vacant" | "reserved" | "occupied" | "expiring" | "maintenance";
            isContractOverdue: boolean;
        };
        SelfAccountPatch: {
            displayName: string;
        };
        PasswordChangeInput: {
            currentPassword: string;
            newPassword: string;
        };
        UploadCompletionInput: {
            byteSize: number;
            sha256: string;
        };
        MeterEvidence: {
            /** Format: uuid */
            readingId: string;
            utility: components["schemas"]["UtilityType"];
            previousValue: number;
            currentValue: number;
            /** Format: date-time */
            readAt: string;
            /** Format: uuid */
            evidenceFileId: string;
        };
        ResidentDocumentFile: {
            /** Format: uuid */
            id: string;
            /** Format: uuid */
            residentId?: string;
            /** Format: uuid */
            fileId: string;
            /** @enum {string} */
            side: "front" | "back" | "other";
        };
        SettlementCalculation: {
            /** Format: int64 */
            depositHeldVnd: number;
            /** Format: int64 */
            outstandingDebtVnd: number;
            /** Format: int64 */
            utilityChargesVnd: number;
            /** Format: int64 */
            depositAppliedVnd: number;
            /** Format: int64 */
            refundVnd: number;
            /** Format: int64 */
            remainingPayableVnd: number;
        };
        ContactChallenge: {
            /** Format: uuid */
            challengeId: string;
            /** Format: date-time */
            expiresAt: string;
            retryAfterSeconds: number;
        };
        ContactVerificationResult: {
            /** @enum {string} */
            status: "verified";
        };
    };
    responses: {
        /** @description Authentication required */
        Error401: {
            headers: {
                [name: string]: unknown;
            };
            content: {
                "application/problem+json": components["schemas"]["Problem"];
            };
        };
        /** @description Permission denied */
        Error403: {
            headers: {
                [name: string]: unknown;
            };
            content: {
                "application/problem+json": components["schemas"]["Problem"];
            };
        };
        /** @description Resource not visible */
        Error404: {
            headers: {
                [name: string]: unknown;
            };
            content: {
                "application/problem+json": components["schemas"]["Problem"];
            };
        };
        /** @description State/idempotency conflict */
        Error409: {
            headers: {
                [name: string]: unknown;
            };
            content: {
                "application/problem+json": components["schemas"]["Problem"];
            };
        };
        /** @description Stale version */
        Error412: {
            headers: {
                [name: string]: unknown;
            };
            content: {
                "application/problem+json": components["schemas"]["Problem"];
            };
        };
        /** @description Validation failed */
        Error422: {
            headers: {
                [name: string]: unknown;
            };
            content: {
                "application/problem+json": components["schemas"]["Problem"];
            };
        };
        /** @description If-Match required */
        Error428: {
            headers: {
                [name: string]: unknown;
            };
            content: {
                "application/problem+json": components["schemas"]["Problem"];
            };
        };
        /** @description Rate limited */
        Error429: {
            headers: {
                [name: string]: unknown;
            };
            content: {
                "application/problem+json": components["schemas"]["Problem"];
            };
        };
    };
    parameters: {
        IdempotencyKey: string;
        /** @description ETag/version from the current representation; stale returns 412. */
        IfMatch: string;
        Limit: number;
        Cursor: string;
    };
    requestBodies: never;
    headers: never;
    pathItems: never;
}
export type $defs = Record<string, never>;
export interface operations {
    createSession: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["LoginInput"];
            };
        };
        responses: {
            /** @description Success */
            200: {
                headers: {
                    /** @description Current resource revision for If-Match commands; invoices/contracts/tickets encode their version. Profile/account may use a revision derived from updatedAt. */
                    ETag?: string;
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: components["schemas"]["Session"];
                    };
                };
            };
            401: components["responses"]["Error401"];
            403: components["responses"]["Error403"];
            404: components["responses"]["Error404"];
            409: components["responses"]["Error409"];
            412: components["responses"]["Error412"];
            422: components["responses"]["Error422"];
            428: components["responses"]["Error428"];
            429: components["responses"]["Error429"];
        };
    };
    refreshSession: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Success */
            200: {
                headers: {
                    /** @description Current resource revision for If-Match commands; invoices/contracts/tickets encode their version. Profile/account may use a revision derived from updatedAt. */
                    ETag?: string;
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: components["schemas"]["Session"];
                    };
                };
            };
            401: components["responses"]["Error401"];
            403: components["responses"]["Error403"];
            404: components["responses"]["Error404"];
            409: components["responses"]["Error409"];
            412: components["responses"]["Error412"];
            422: components["responses"]["Error422"];
            428: components["responses"]["Error428"];
            429: components["responses"]["Error429"];
        };
    };
    logout: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Actual current refresh session revoked before acknowledging; repeating logout is safe. */
            204: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            401: components["responses"]["Error401"];
            403: components["responses"]["Error403"];
            404: components["responses"]["Error404"];
            409: components["responses"]["Error409"];
            412: components["responses"]["Error412"];
            422: components["responses"]["Error422"];
            428: components["responses"]["Error428"];
            429: components["responses"]["Error429"];
        };
    };
    registerInvitedResident: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["RegistrationInput"];
            };
        };
        responses: {
            /** @description Success */
            201: {
                headers: {
                    /** @description Current resource revision for If-Match commands; invoices/contracts/tickets encode their version. Profile/account may use a revision derived from updatedAt. */
                    ETag?: string;
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: components["schemas"]["Account"];
                    };
                };
            };
            401: components["responses"]["Error401"];
            403: components["responses"]["Error403"];
            404: components["responses"]["Error404"];
            409: components["responses"]["Error409"];
            412: components["responses"]["Error412"];
            422: components["responses"]["Error422"];
            428: components["responses"]["Error428"];
            429: components["responses"]["Error429"];
        };
    };
    requestContactChallenge: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["ContactChallengeInput"];
            };
        };
        responses: {
            /** @description Success */
            202: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: components["schemas"]["ContactChallenge"];
                    };
                };
            };
            401: components["responses"]["Error401"];
            403: components["responses"]["Error403"];
            404: components["responses"]["Error404"];
            409: components["responses"]["Error409"];
            412: components["responses"]["Error412"];
            422: components["responses"]["Error422"];
            428: components["responses"]["Error428"];
            429: components["responses"]["Error429"];
        };
    };
    completeContactVerification: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["ContactVerificationInput"];
            };
        };
        responses: {
            /** @description Success */
            200: {
                headers: {
                    /** @description Current resource revision for If-Match commands; invoices/contracts/tickets encode their version. Profile/account may use a revision derived from updatedAt. */
                    ETag?: string;
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: components["schemas"]["ContactVerificationResult"];
                    };
                };
            };
            401: components["responses"]["Error401"];
            403: components["responses"]["Error403"];
            404: components["responses"]["Error404"];
            409: components["responses"]["Error409"];
            412: components["responses"]["Error412"];
            422: components["responses"]["Error422"];
            428: components["responses"]["Error428"];
            429: components["responses"]["Error429"];
        };
    };
    getCurrentAccount: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Success */
            200: {
                headers: {
                    /** @description Current resource revision for If-Match commands; invoices/contracts/tickets encode their version. Profile/account may use a revision derived from updatedAt. */
                    ETag?: string;
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: components["schemas"]["Account"];
                    };
                };
            };
            401: components["responses"]["Error401"];
            403: components["responses"]["Error403"];
            404: components["responses"]["Error404"];
            409: components["responses"]["Error409"];
            412: components["responses"]["Error412"];
            422: components["responses"]["Error422"];
            428: components["responses"]["Error428"];
            429: components["responses"]["Error429"];
        };
    };
    getOwnResidentProfile: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Success */
            200: {
                headers: {
                    /** @description Current resource revision for If-Match commands; invoices/contracts/tickets encode their version. Profile/account may use a revision derived from updatedAt. */
                    ETag?: string;
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: components["schemas"]["Resident"];
                    };
                };
            };
            401: components["responses"]["Error401"];
            403: components["responses"]["Error403"];
            404: components["responses"]["Error404"];
            409: components["responses"]["Error409"];
            412: components["responses"]["Error412"];
            422: components["responses"]["Error422"];
            428: components["responses"]["Error428"];
            429: components["responses"]["Error429"];
        };
    };
    updateOwnResidentProfile: {
        parameters: {
            query?: never;
            header: {
                "Idempotency-Key": components["parameters"]["IdempotencyKey"];
                /** @description ETag/version from the current representation; stale returns 412. */
                "If-Match": components["parameters"]["IfMatch"];
            };
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["ResidentProfilePatch"];
            };
        };
        responses: {
            /** @description Success */
            200: {
                headers: {
                    /** @description Current resource revision for If-Match commands; invoices/contracts/tickets encode their version. Profile/account may use a revision derived from updatedAt. */
                    ETag?: string;
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: components["schemas"]["Resident"];
                    };
                };
            };
            401: components["responses"]["Error401"];
            403: components["responses"]["Error403"];
            404: components["responses"]["Error404"];
            409: components["responses"]["Error409"];
            412: components["responses"]["Error412"];
            422: components["responses"]["Error422"];
            428: components["responses"]["Error428"];
            429: components["responses"]["Error429"];
        };
    };
    listAccounts: {
        parameters: {
            query?: {
                limit?: components["parameters"]["Limit"];
                cursor?: components["parameters"]["Cursor"];
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Success */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: components["schemas"]["Account"][];
                        page?: components["schemas"]["Pagination"];
                    };
                };
            };
            401: components["responses"]["Error401"];
            403: components["responses"]["Error403"];
            404: components["responses"]["Error404"];
            409: components["responses"]["Error409"];
            412: components["responses"]["Error412"];
            422: components["responses"]["Error422"];
            428: components["responses"]["Error428"];
            429: components["responses"]["Error429"];
        };
    };
    createAccount: {
        parameters: {
            query?: never;
            header: {
                "Idempotency-Key": components["parameters"]["IdempotencyKey"];
            };
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["AccountCreate"];
            };
        };
        responses: {
            /** @description Success */
            201: {
                headers: {
                    /** @description Current resource revision for If-Match commands; invoices/contracts/tickets encode their version. Profile/account may use a revision derived from updatedAt. */
                    ETag?: string;
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: components["schemas"]["Account"];
                    };
                };
            };
            401: components["responses"]["Error401"];
            403: components["responses"]["Error403"];
            404: components["responses"]["Error404"];
            409: components["responses"]["Error409"];
            412: components["responses"]["Error412"];
            422: components["responses"]["Error422"];
            428: components["responses"]["Error428"];
            429: components["responses"]["Error429"];
        };
    };
    setAccountRole: {
        parameters: {
            query?: never;
            header: {
                "Idempotency-Key": components["parameters"]["IdempotencyKey"];
                /** @description ETag/version from the current representation; stale returns 412. */
                "If-Match": components["parameters"]["IfMatch"];
            };
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["RolePatch"];
            };
        };
        responses: {
            /** @description Success */
            200: {
                headers: {
                    /** @description Current resource revision for If-Match commands; invoices/contracts/tickets encode their version. Profile/account may use a revision derived from updatedAt. */
                    ETag?: string;
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: components["schemas"]["Account"];
                    };
                };
            };
            401: components["responses"]["Error401"];
            403: components["responses"]["Error403"];
            404: components["responses"]["Error404"];
            409: components["responses"]["Error409"];
            412: components["responses"]["Error412"];
            422: components["responses"]["Error422"];
            428: components["responses"]["Error428"];
            429: components["responses"]["Error429"];
        };
    };
    setAccountStatus: {
        parameters: {
            query?: never;
            header: {
                "Idempotency-Key": components["parameters"]["IdempotencyKey"];
                /** @description ETag/version from the current representation; stale returns 412. */
                "If-Match": components["parameters"]["IfMatch"];
            };
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["AccountStatusPatch"];
            };
        };
        responses: {
            /** @description Success */
            200: {
                headers: {
                    /** @description Current resource revision for If-Match commands; invoices/contracts/tickets encode their version. Profile/account may use a revision derived from updatedAt. */
                    ETag?: string;
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: components["schemas"]["Account"];
                    };
                };
            };
            401: components["responses"]["Error401"];
            403: components["responses"]["Error403"];
            404: components["responses"]["Error404"];
            409: components["responses"]["Error409"];
            412: components["responses"]["Error412"];
            422: components["responses"]["Error422"];
            428: components["responses"]["Error428"];
            429: components["responses"]["Error429"];
        };
    };
    getProperty: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Success */
            200: {
                headers: {
                    /** @description Current resource revision for If-Match commands; invoices/contracts/tickets encode their version. Profile/account may use a revision derived from updatedAt. */
                    ETag?: string;
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: components["schemas"]["PropertySettings"];
                    };
                };
            };
            401: components["responses"]["Error401"];
            403: components["responses"]["Error403"];
            404: components["responses"]["Error404"];
            409: components["responses"]["Error409"];
            412: components["responses"]["Error412"];
            422: components["responses"]["Error422"];
            428: components["responses"]["Error428"];
            429: components["responses"]["Error429"];
        };
    };
    initializeSingleProperty: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["PropertyInitializationInput"];
            };
        };
        responses: {
            /** @description Success */
            200: {
                headers: {
                    /** @description Current resource revision for If-Match commands; invoices/contracts/tickets encode their version. Profile/account may use a revision derived from updatedAt. */
                    ETag?: string;
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: components["schemas"]["PropertySettings"];
                    };
                };
            };
            401: components["responses"]["Error401"];
            403: components["responses"]["Error403"];
            404: components["responses"]["Error404"];
            409: components["responses"]["Error409"];
            412: components["responses"]["Error412"];
            422: components["responses"]["Error422"];
            428: components["responses"]["Error428"];
            429: components["responses"]["Error429"];
        };
    };
    configureSingleProperty: {
        parameters: {
            query?: never;
            header: {
                "Idempotency-Key": components["parameters"]["IdempotencyKey"];
                /** @description ETag/version from the current representation; stale returns 412. */
                "If-Match": components["parameters"]["IfMatch"];
            };
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["PropertySettingsInput"];
            };
        };
        responses: {
            /** @description Success */
            200: {
                headers: {
                    /** @description Current resource revision for If-Match commands; invoices/contracts/tickets encode their version. Profile/account may use a revision derived from updatedAt. */
                    ETag?: string;
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: components["schemas"]["PropertySettings"];
                    };
                };
            };
            401: components["responses"]["Error401"];
            403: components["responses"]["Error403"];
            404: components["responses"]["Error404"];
            409: components["responses"]["Error409"];
            412: components["responses"]["Error412"];
            422: components["responses"]["Error422"];
            428: components["responses"]["Error428"];
            429: components["responses"]["Error429"];
        };
    };
    listFloor: {
        parameters: {
            query?: {
                limit?: components["parameters"]["Limit"];
                cursor?: components["parameters"]["Cursor"];
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Success */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: components["schemas"]["Floor"][];
                        page?: components["schemas"]["Pagination"];
                    };
                };
            };
            401: components["responses"]["Error401"];
            403: components["responses"]["Error403"];
            404: components["responses"]["Error404"];
            409: components["responses"]["Error409"];
            412: components["responses"]["Error412"];
            422: components["responses"]["Error422"];
            428: components["responses"]["Error428"];
            429: components["responses"]["Error429"];
        };
    };
    createFloor: {
        parameters: {
            query?: never;
            header: {
                "Idempotency-Key": components["parameters"]["IdempotencyKey"];
            };
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["FloorCreateInput"];
            };
        };
        responses: {
            /** @description Success */
            201: {
                headers: {
                    /** @description Current resource revision for If-Match commands; invoices/contracts/tickets encode their version. Profile/account may use a revision derived from updatedAt. */
                    ETag?: string;
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: components["schemas"]["Floor"];
                    };
                };
            };
            401: components["responses"]["Error401"];
            403: components["responses"]["Error403"];
            404: components["responses"]["Error404"];
            409: components["responses"]["Error409"];
            412: components["responses"]["Error412"];
            422: components["responses"]["Error422"];
            428: components["responses"]["Error428"];
            429: components["responses"]["Error429"];
        };
    };
    getFloor: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Success */
            200: {
                headers: {
                    /** @description Current resource revision for If-Match commands; invoices/contracts/tickets encode their version. Profile/account may use a revision derived from updatedAt. */
                    ETag?: string;
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: components["schemas"]["Floor"];
                    };
                };
            };
            401: components["responses"]["Error401"];
            403: components["responses"]["Error403"];
            404: components["responses"]["Error404"];
            409: components["responses"]["Error409"];
            412: components["responses"]["Error412"];
            422: components["responses"]["Error422"];
            428: components["responses"]["Error428"];
            429: components["responses"]["Error429"];
        };
    };
    deleteFloor: {
        parameters: {
            query?: never;
            header: {
                "Idempotency-Key": components["parameters"]["IdempotencyKey"];
                /** @description ETag/version from the current representation; stale returns 412. */
                "If-Match": components["parameters"]["IfMatch"];
            };
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Success */
            200: {
                headers: {
                    /** @description Current resource revision for If-Match commands; invoices/contracts/tickets encode their version. Profile/account may use a revision derived from updatedAt. */
                    ETag?: string;
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: components["schemas"]["Job"];
                    };
                };
            };
            401: components["responses"]["Error401"];
            403: components["responses"]["Error403"];
            404: components["responses"]["Error404"];
            409: components["responses"]["Error409"];
            412: components["responses"]["Error412"];
            422: components["responses"]["Error422"];
            428: components["responses"]["Error428"];
            429: components["responses"]["Error429"];
        };
    };
    updateFloor: {
        parameters: {
            query?: never;
            header: {
                "Idempotency-Key": components["parameters"]["IdempotencyKey"];
                /** @description ETag/version from the current representation; stale returns 412. */
                "If-Match": components["parameters"]["IfMatch"];
            };
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["FloorInput"];
            };
        };
        responses: {
            /** @description Success */
            200: {
                headers: {
                    /** @description Current resource revision for If-Match commands; invoices/contracts/tickets encode their version. Profile/account may use a revision derived from updatedAt. */
                    ETag?: string;
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: components["schemas"]["Floor"];
                    };
                };
            };
            401: components["responses"]["Error401"];
            403: components["responses"]["Error403"];
            404: components["responses"]["Error404"];
            409: components["responses"]["Error409"];
            412: components["responses"]["Error412"];
            422: components["responses"]["Error422"];
            428: components["responses"]["Error428"];
            429: components["responses"]["Error429"];
        };
    };
    listRoom: {
        parameters: {
            query?: {
                limit?: components["parameters"]["Limit"];
                cursor?: components["parameters"]["Cursor"];
                /** @description Filter inside server-authorized scope only; never overrides role/ownership. */
                floorId?: string;
                /** @description Filter inside server-authorized scope only; never overrides role/ownership. */
                operationalStatus?: components["schemas"]["RoomStatus"];
                /** @description Filter inside server-authorized scope only; never overrides role/ownership. */
                search?: string;
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Success */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: components["schemas"]["Room"][];
                        page?: components["schemas"]["Pagination"];
                    };
                };
            };
            401: components["responses"]["Error401"];
            403: components["responses"]["Error403"];
            404: components["responses"]["Error404"];
            409: components["responses"]["Error409"];
            412: components["responses"]["Error412"];
            422: components["responses"]["Error422"];
            428: components["responses"]["Error428"];
            429: components["responses"]["Error429"];
        };
    };
    createRoom: {
        parameters: {
            query?: never;
            header: {
                "Idempotency-Key": components["parameters"]["IdempotencyKey"];
            };
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["RoomCreateInput"];
            };
        };
        responses: {
            /** @description Success */
            201: {
                headers: {
                    /** @description Current resource revision for If-Match commands; invoices/contracts/tickets encode their version. Profile/account may use a revision derived from updatedAt. */
                    ETag?: string;
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: components["schemas"]["Room"];
                    };
                };
            };
            401: components["responses"]["Error401"];
            403: components["responses"]["Error403"];
            404: components["responses"]["Error404"];
            409: components["responses"]["Error409"];
            412: components["responses"]["Error412"];
            422: components["responses"]["Error422"];
            428: components["responses"]["Error428"];
            429: components["responses"]["Error429"];
        };
    };
    getRoom: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Success */
            200: {
                headers: {
                    /** @description Current resource revision for If-Match commands; invoices/contracts/tickets encode their version. Profile/account may use a revision derived from updatedAt. */
                    ETag?: string;
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: components["schemas"]["Room"];
                    };
                };
            };
            401: components["responses"]["Error401"];
            403: components["responses"]["Error403"];
            404: components["responses"]["Error404"];
            409: components["responses"]["Error409"];
            412: components["responses"]["Error412"];
            422: components["responses"]["Error422"];
            428: components["responses"]["Error428"];
            429: components["responses"]["Error429"];
        };
    };
    deleteRoom: {
        parameters: {
            query?: never;
            header: {
                "Idempotency-Key": components["parameters"]["IdempotencyKey"];
                /** @description ETag/version from the current representation; stale returns 412. */
                "If-Match": components["parameters"]["IfMatch"];
            };
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Success */
            200: {
                headers: {
                    /** @description Current resource revision for If-Match commands; invoices/contracts/tickets encode their version. Profile/account may use a revision derived from updatedAt. */
                    ETag?: string;
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: components["schemas"]["Job"];
                    };
                };
            };
            401: components["responses"]["Error401"];
            403: components["responses"]["Error403"];
            404: components["responses"]["Error404"];
            409: components["responses"]["Error409"];
            412: components["responses"]["Error412"];
            422: components["responses"]["Error422"];
            428: components["responses"]["Error428"];
            429: components["responses"]["Error429"];
        };
    };
    updateRoom: {
        parameters: {
            query?: never;
            header: {
                "Idempotency-Key": components["parameters"]["IdempotencyKey"];
                /** @description ETag/version from the current representation; stale returns 412. */
                "If-Match": components["parameters"]["IfMatch"];
            };
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["RoomInput"];
            };
        };
        responses: {
            /** @description Success */
            200: {
                headers: {
                    /** @description Current resource revision for If-Match commands; invoices/contracts/tickets encode their version. Profile/account may use a revision derived from updatedAt. */
                    ETag?: string;
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: components["schemas"]["Room"];
                    };
                };
            };
            401: components["responses"]["Error401"];
            403: components["responses"]["Error403"];
            404: components["responses"]["Error404"];
            409: components["responses"]["Error409"];
            412: components["responses"]["Error412"];
            422: components["responses"]["Error422"];
            428: components["responses"]["Error428"];
            429: components["responses"]["Error429"];
        };
    };
    listVehicle: {
        parameters: {
            query?: {
                limit?: components["parameters"]["Limit"];
                cursor?: components["parameters"]["Cursor"];
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Success */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: components["schemas"]["Vehicle"][];
                        page?: components["schemas"]["Pagination"];
                    };
                };
            };
            401: components["responses"]["Error401"];
            403: components["responses"]["Error403"];
            404: components["responses"]["Error404"];
            409: components["responses"]["Error409"];
            412: components["responses"]["Error412"];
            422: components["responses"]["Error422"];
            428: components["responses"]["Error428"];
            429: components["responses"]["Error429"];
        };
    };
    createVehicle: {
        parameters: {
            query?: never;
            header: {
                "Idempotency-Key": components["parameters"]["IdempotencyKey"];
            };
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["VehicleCreateInput"];
            };
        };
        responses: {
            /** @description Success */
            201: {
                headers: {
                    /** @description Current resource revision for If-Match commands; invoices/contracts/tickets encode their version. Profile/account may use a revision derived from updatedAt. */
                    ETag?: string;
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: components["schemas"]["Vehicle"];
                    };
                };
            };
            401: components["responses"]["Error401"];
            403: components["responses"]["Error403"];
            404: components["responses"]["Error404"];
            409: components["responses"]["Error409"];
            412: components["responses"]["Error412"];
            422: components["responses"]["Error422"];
            428: components["responses"]["Error428"];
            429: components["responses"]["Error429"];
        };
    };
    getVehicle: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Success */
            200: {
                headers: {
                    /** @description Current resource revision for If-Match commands; invoices/contracts/tickets encode their version. Profile/account may use a revision derived from updatedAt. */
                    ETag?: string;
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: components["schemas"]["Vehicle"];
                    };
                };
            };
            401: components["responses"]["Error401"];
            403: components["responses"]["Error403"];
            404: components["responses"]["Error404"];
            409: components["responses"]["Error409"];
            412: components["responses"]["Error412"];
            422: components["responses"]["Error422"];
            428: components["responses"]["Error428"];
            429: components["responses"]["Error429"];
        };
    };
    deleteVehicle: {
        parameters: {
            query?: never;
            header: {
                "Idempotency-Key": components["parameters"]["IdempotencyKey"];
                /** @description ETag/version from the current representation; stale returns 412. */
                "If-Match": components["parameters"]["IfMatch"];
            };
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Success */
            200: {
                headers: {
                    /** @description Current resource revision for If-Match commands; invoices/contracts/tickets encode their version. Profile/account may use a revision derived from updatedAt. */
                    ETag?: string;
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: components["schemas"]["Job"];
                    };
                };
            };
            401: components["responses"]["Error401"];
            403: components["responses"]["Error403"];
            404: components["responses"]["Error404"];
            409: components["responses"]["Error409"];
            412: components["responses"]["Error412"];
            422: components["responses"]["Error422"];
            428: components["responses"]["Error428"];
            429: components["responses"]["Error429"];
        };
    };
    updateVehicle: {
        parameters: {
            query?: never;
            header: {
                "Idempotency-Key": components["parameters"]["IdempotencyKey"];
                /** @description ETag/version from the current representation; stale returns 412. */
                "If-Match": components["parameters"]["IfMatch"];
            };
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["VehicleInput"];
            };
        };
        responses: {
            /** @description Success */
            200: {
                headers: {
                    /** @description Current resource revision for If-Match commands; invoices/contracts/tickets encode their version. Profile/account may use a revision derived from updatedAt. */
                    ETag?: string;
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: components["schemas"]["Vehicle"];
                    };
                };
            };
            401: components["responses"]["Error401"];
            403: components["responses"]["Error403"];
            404: components["responses"]["Error404"];
            409: components["responses"]["Error409"];
            412: components["responses"]["Error412"];
            422: components["responses"]["Error422"];
            428: components["responses"]["Error428"];
            429: components["responses"]["Error429"];
        };
    };
    listTariffPlan: {
        parameters: {
            query?: {
                limit?: components["parameters"]["Limit"];
                cursor?: components["parameters"]["Cursor"];
                /** @description Filter inside server-authorized scope only; never overrides role/ownership. */
                utility?: components["schemas"]["UtilityType"];
                /** @description Filter inside server-authorized scope only; never overrides role/ownership. */
                effectiveOn?: string;
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Success */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: components["schemas"]["TariffPlan"][];
                        page?: components["schemas"]["Pagination"];
                    };
                };
            };
            401: components["responses"]["Error401"];
            403: components["responses"]["Error403"];
            404: components["responses"]["Error404"];
            409: components["responses"]["Error409"];
            412: components["responses"]["Error412"];
            422: components["responses"]["Error422"];
            428: components["responses"]["Error428"];
            429: components["responses"]["Error429"];
        };
    };
    createTariffPlan: {
        parameters: {
            query?: never;
            header: {
                "Idempotency-Key": components["parameters"]["IdempotencyKey"];
            };
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["TariffPlanCreateInput"];
            };
        };
        responses: {
            /** @description Success */
            201: {
                headers: {
                    /** @description Current resource revision for If-Match commands; invoices/contracts/tickets encode their version. Profile/account may use a revision derived from updatedAt. */
                    ETag?: string;
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: components["schemas"]["TariffPlan"];
                    };
                };
            };
            401: components["responses"]["Error401"];
            403: components["responses"]["Error403"];
            404: components["responses"]["Error404"];
            409: components["responses"]["Error409"];
            412: components["responses"]["Error412"];
            422: components["responses"]["Error422"];
            428: components["responses"]["Error428"];
            429: components["responses"]["Error429"];
        };
    };
    getTariffPlan: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Success */
            200: {
                headers: {
                    /** @description Current resource revision for If-Match commands; invoices/contracts/tickets encode their version. Profile/account may use a revision derived from updatedAt. */
                    ETag?: string;
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: components["schemas"]["TariffPlan"];
                    };
                };
            };
            401: components["responses"]["Error401"];
            403: components["responses"]["Error403"];
            404: components["responses"]["Error404"];
            409: components["responses"]["Error409"];
            412: components["responses"]["Error412"];
            422: components["responses"]["Error422"];
            428: components["responses"]["Error428"];
            429: components["responses"]["Error429"];
        };
    };
    deleteTariffPlan: {
        parameters: {
            query?: never;
            header: {
                "Idempotency-Key": components["parameters"]["IdempotencyKey"];
                /** @description ETag/version from the current representation; stale returns 412. */
                "If-Match": components["parameters"]["IfMatch"];
            };
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Success */
            200: {
                headers: {
                    /** @description Current resource revision for If-Match commands; invoices/contracts/tickets encode their version. Profile/account may use a revision derived from updatedAt. */
                    ETag?: string;
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: components["schemas"]["Job"];
                    };
                };
            };
            401: components["responses"]["Error401"];
            403: components["responses"]["Error403"];
            404: components["responses"]["Error404"];
            409: components["responses"]["Error409"];
            412: components["responses"]["Error412"];
            422: components["responses"]["Error422"];
            428: components["responses"]["Error428"];
            429: components["responses"]["Error429"];
        };
    };
    updateTariffPlan: {
        parameters: {
            query?: never;
            header: {
                "Idempotency-Key": components["parameters"]["IdempotencyKey"];
                /** @description ETag/version from the current representation; stale returns 412. */
                "If-Match": components["parameters"]["IfMatch"];
            };
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["TariffPlanInput"];
            };
        };
        responses: {
            /** @description Success */
            200: {
                headers: {
                    /** @description Current resource revision for If-Match commands; invoices/contracts/tickets encode their version. Profile/account may use a revision derived from updatedAt. */
                    ETag?: string;
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: components["schemas"]["TariffPlan"];
                    };
                };
            };
            401: components["responses"]["Error401"];
            403: components["responses"]["Error403"];
            404: components["responses"]["Error404"];
            409: components["responses"]["Error409"];
            412: components["responses"]["Error412"];
            422: components["responses"]["Error422"];
            428: components["responses"]["Error428"];
            429: components["responses"]["Error429"];
        };
    };
    listTariffTier: {
        parameters: {
            query?: {
                limit?: components["parameters"]["Limit"];
                cursor?: components["parameters"]["Cursor"];
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Success */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: components["schemas"]["TariffTier"][];
                        page?: components["schemas"]["Pagination"];
                    };
                };
            };
            401: components["responses"]["Error401"];
            403: components["responses"]["Error403"];
            404: components["responses"]["Error404"];
            409: components["responses"]["Error409"];
            412: components["responses"]["Error412"];
            422: components["responses"]["Error422"];
            428: components["responses"]["Error428"];
            429: components["responses"]["Error429"];
        };
    };
    createTariffTier: {
        parameters: {
            query?: never;
            header: {
                "Idempotency-Key": components["parameters"]["IdempotencyKey"];
            };
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["TariffTierCreateInput"];
            };
        };
        responses: {
            /** @description Success */
            201: {
                headers: {
                    /** @description Current resource revision for If-Match commands; invoices/contracts/tickets encode their version. Profile/account may use a revision derived from updatedAt. */
                    ETag?: string;
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: components["schemas"]["TariffTier"];
                    };
                };
            };
            401: components["responses"]["Error401"];
            403: components["responses"]["Error403"];
            404: components["responses"]["Error404"];
            409: components["responses"]["Error409"];
            412: components["responses"]["Error412"];
            422: components["responses"]["Error422"];
            428: components["responses"]["Error428"];
            429: components["responses"]["Error429"];
        };
    };
    getTariffTier: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Success */
            200: {
                headers: {
                    /** @description Current resource revision for If-Match commands; invoices/contracts/tickets encode their version. Profile/account may use a revision derived from updatedAt. */
                    ETag?: string;
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: components["schemas"]["TariffTier"];
                    };
                };
            };
            401: components["responses"]["Error401"];
            403: components["responses"]["Error403"];
            404: components["responses"]["Error404"];
            409: components["responses"]["Error409"];
            412: components["responses"]["Error412"];
            422: components["responses"]["Error422"];
            428: components["responses"]["Error428"];
            429: components["responses"]["Error429"];
        };
    };
    deleteTariffTier: {
        parameters: {
            query?: never;
            header: {
                "Idempotency-Key": components["parameters"]["IdempotencyKey"];
                /** @description ETag/version from the current representation; stale returns 412. */
                "If-Match": components["parameters"]["IfMatch"];
            };
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Success */
            200: {
                headers: {
                    /** @description Current resource revision for If-Match commands; invoices/contracts/tickets encode their version. Profile/account may use a revision derived from updatedAt. */
                    ETag?: string;
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: components["schemas"]["Job"];
                    };
                };
            };
            401: components["responses"]["Error401"];
            403: components["responses"]["Error403"];
            404: components["responses"]["Error404"];
            409: components["responses"]["Error409"];
            412: components["responses"]["Error412"];
            422: components["responses"]["Error422"];
            428: components["responses"]["Error428"];
            429: components["responses"]["Error429"];
        };
    };
    updateTariffTier: {
        parameters: {
            query?: never;
            header: {
                "Idempotency-Key": components["parameters"]["IdempotencyKey"];
                /** @description ETag/version from the current representation; stale returns 412. */
                "If-Match": components["parameters"]["IfMatch"];
            };
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["TariffTierInput"];
            };
        };
        responses: {
            /** @description Success */
            200: {
                headers: {
                    /** @description Current resource revision for If-Match commands; invoices/contracts/tickets encode their version. Profile/account may use a revision derived from updatedAt. */
                    ETag?: string;
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: components["schemas"]["TariffTier"];
                    };
                };
            };
            401: components["responses"]["Error401"];
            403: components["responses"]["Error403"];
            404: components["responses"]["Error404"];
            409: components["responses"]["Error409"];
            412: components["responses"]["Error412"];
            422: components["responses"]["Error422"];
            428: components["responses"]["Error428"];
            429: components["responses"]["Error429"];
        };
    };
    listService: {
        parameters: {
            query?: {
                limit?: components["parameters"]["Limit"];
                cursor?: components["parameters"]["Cursor"];
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Success */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: components["schemas"]["Service"][];
                        page?: components["schemas"]["Pagination"];
                    };
                };
            };
            401: components["responses"]["Error401"];
            403: components["responses"]["Error403"];
            404: components["responses"]["Error404"];
            409: components["responses"]["Error409"];
            412: components["responses"]["Error412"];
            422: components["responses"]["Error422"];
            428: components["responses"]["Error428"];
            429: components["responses"]["Error429"];
        };
    };
    createService: {
        parameters: {
            query?: never;
            header: {
                "Idempotency-Key": components["parameters"]["IdempotencyKey"];
            };
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["ServiceCreateInput"];
            };
        };
        responses: {
            /** @description Success */
            201: {
                headers: {
                    /** @description Current resource revision for If-Match commands; invoices/contracts/tickets encode their version. Profile/account may use a revision derived from updatedAt. */
                    ETag?: string;
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: components["schemas"]["Service"];
                    };
                };
            };
            401: components["responses"]["Error401"];
            403: components["responses"]["Error403"];
            404: components["responses"]["Error404"];
            409: components["responses"]["Error409"];
            412: components["responses"]["Error412"];
            422: components["responses"]["Error422"];
            428: components["responses"]["Error428"];
            429: components["responses"]["Error429"];
        };
    };
    getService: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Success */
            200: {
                headers: {
                    /** @description Current resource revision for If-Match commands; invoices/contracts/tickets encode their version. Profile/account may use a revision derived from updatedAt. */
                    ETag?: string;
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: components["schemas"]["Service"];
                    };
                };
            };
            401: components["responses"]["Error401"];
            403: components["responses"]["Error403"];
            404: components["responses"]["Error404"];
            409: components["responses"]["Error409"];
            412: components["responses"]["Error412"];
            422: components["responses"]["Error422"];
            428: components["responses"]["Error428"];
            429: components["responses"]["Error429"];
        };
    };
    deleteService: {
        parameters: {
            query?: never;
            header: {
                "Idempotency-Key": components["parameters"]["IdempotencyKey"];
                /** @description ETag/version from the current representation; stale returns 412. */
                "If-Match": components["parameters"]["IfMatch"];
            };
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Success */
            200: {
                headers: {
                    /** @description Current resource revision for If-Match commands; invoices/contracts/tickets encode their version. Profile/account may use a revision derived from updatedAt. */
                    ETag?: string;
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: components["schemas"]["Job"];
                    };
                };
            };
            401: components["responses"]["Error401"];
            403: components["responses"]["Error403"];
            404: components["responses"]["Error404"];
            409: components["responses"]["Error409"];
            412: components["responses"]["Error412"];
            422: components["responses"]["Error422"];
            428: components["responses"]["Error428"];
            429: components["responses"]["Error429"];
        };
    };
    updateService: {
        parameters: {
            query?: never;
            header: {
                "Idempotency-Key": components["parameters"]["IdempotencyKey"];
                /** @description ETag/version from the current representation; stale returns 412. */
                "If-Match": components["parameters"]["IfMatch"];
            };
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["ServiceInput"];
            };
        };
        responses: {
            /** @description Success */
            200: {
                headers: {
                    /** @description Current resource revision for If-Match commands; invoices/contracts/tickets encode their version. Profile/account may use a revision derived from updatedAt. */
                    ETag?: string;
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: components["schemas"]["Service"];
                    };
                };
            };
            401: components["responses"]["Error401"];
            403: components["responses"]["Error403"];
            404: components["responses"]["Error404"];
            409: components["responses"]["Error409"];
            412: components["responses"]["Error412"];
            422: components["responses"]["Error422"];
            428: components["responses"]["Error428"];
            429: components["responses"]["Error429"];
        };
    };
    listServiceRate: {
        parameters: {
            query?: {
                limit?: components["parameters"]["Limit"];
                cursor?: components["parameters"]["Cursor"];
                /** @description Filter inside server-authorized scope only; never overrides role/ownership. */
                serviceId?: string;
                /** @description Filter inside server-authorized scope only; never overrides role/ownership. */
                effectiveOn?: string;
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Success */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: components["schemas"]["ServiceRate"][];
                        page?: components["schemas"]["Pagination"];
                    };
                };
            };
            401: components["responses"]["Error401"];
            403: components["responses"]["Error403"];
            404: components["responses"]["Error404"];
            409: components["responses"]["Error409"];
            412: components["responses"]["Error412"];
            422: components["responses"]["Error422"];
            428: components["responses"]["Error428"];
            429: components["responses"]["Error429"];
        };
    };
    createServiceRate: {
        parameters: {
            query?: never;
            header: {
                "Idempotency-Key": components["parameters"]["IdempotencyKey"];
            };
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["ServiceRateCreateInput"];
            };
        };
        responses: {
            /** @description Success */
            201: {
                headers: {
                    /** @description Current resource revision for If-Match commands; invoices/contracts/tickets encode their version. Profile/account may use a revision derived from updatedAt. */
                    ETag?: string;
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: components["schemas"]["ServiceRate"];
                    };
                };
            };
            401: components["responses"]["Error401"];
            403: components["responses"]["Error403"];
            404: components["responses"]["Error404"];
            409: components["responses"]["Error409"];
            412: components["responses"]["Error412"];
            422: components["responses"]["Error422"];
            428: components["responses"]["Error428"];
            429: components["responses"]["Error429"];
        };
    };
    getServiceRate: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Success */
            200: {
                headers: {
                    /** @description Current resource revision for If-Match commands; invoices/contracts/tickets encode their version. Profile/account may use a revision derived from updatedAt. */
                    ETag?: string;
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: components["schemas"]["ServiceRate"];
                    };
                };
            };
            401: components["responses"]["Error401"];
            403: components["responses"]["Error403"];
            404: components["responses"]["Error404"];
            409: components["responses"]["Error409"];
            412: components["responses"]["Error412"];
            422: components["responses"]["Error422"];
            428: components["responses"]["Error428"];
            429: components["responses"]["Error429"];
        };
    };
    deleteServiceRate: {
        parameters: {
            query?: never;
            header: {
                "Idempotency-Key": components["parameters"]["IdempotencyKey"];
                /** @description ETag/version from the current representation; stale returns 412. */
                "If-Match": components["parameters"]["IfMatch"];
            };
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Success */
            200: {
                headers: {
                    /** @description Current resource revision for If-Match commands; invoices/contracts/tickets encode their version. Profile/account may use a revision derived from updatedAt. */
                    ETag?: string;
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: components["schemas"]["Job"];
                    };
                };
            };
            401: components["responses"]["Error401"];
            403: components["responses"]["Error403"];
            404: components["responses"]["Error404"];
            409: components["responses"]["Error409"];
            412: components["responses"]["Error412"];
            422: components["responses"]["Error422"];
            428: components["responses"]["Error428"];
            429: components["responses"]["Error429"];
        };
    };
    updateServiceRate: {
        parameters: {
            query?: never;
            header: {
                "Idempotency-Key": components["parameters"]["IdempotencyKey"];
                /** @description ETag/version from the current representation; stale returns 412. */
                "If-Match": components["parameters"]["IfMatch"];
            };
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["ServiceRateInput"];
            };
        };
        responses: {
            /** @description Success */
            200: {
                headers: {
                    /** @description Current resource revision for If-Match commands; invoices/contracts/tickets encode their version. Profile/account may use a revision derived from updatedAt. */
                    ETag?: string;
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: components["schemas"]["ServiceRate"];
                    };
                };
            };
            401: components["responses"]["Error401"];
            403: components["responses"]["Error403"];
            404: components["responses"]["Error404"];
            409: components["responses"]["Error409"];
            412: components["responses"]["Error412"];
            422: components["responses"]["Error422"];
            428: components["responses"]["Error428"];
            429: components["responses"]["Error429"];
        };
    };
    listBillingPeriod: {
        parameters: {
            query?: {
                limit?: components["parameters"]["Limit"];
                cursor?: components["parameters"]["Cursor"];
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Success */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: components["schemas"]["BillingPeriod"][];
                        page?: components["schemas"]["Pagination"];
                    };
                };
            };
            401: components["responses"]["Error401"];
            403: components["responses"]["Error403"];
            404: components["responses"]["Error404"];
            409: components["responses"]["Error409"];
            412: components["responses"]["Error412"];
            422: components["responses"]["Error422"];
            428: components["responses"]["Error428"];
            429: components["responses"]["Error429"];
        };
    };
    createBillingPeriod: {
        parameters: {
            query?: never;
            header: {
                "Idempotency-Key": components["parameters"]["IdempotencyKey"];
            };
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["BillingPeriodCreateInput"];
            };
        };
        responses: {
            /** @description Success */
            201: {
                headers: {
                    /** @description Current resource revision for If-Match commands; invoices/contracts/tickets encode their version. Profile/account may use a revision derived from updatedAt. */
                    ETag?: string;
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: components["schemas"]["BillingPeriod"];
                    };
                };
            };
            401: components["responses"]["Error401"];
            403: components["responses"]["Error403"];
            404: components["responses"]["Error404"];
            409: components["responses"]["Error409"];
            412: components["responses"]["Error412"];
            422: components["responses"]["Error422"];
            428: components["responses"]["Error428"];
            429: components["responses"]["Error429"];
        };
    };
    getBillingPeriod: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Success */
            200: {
                headers: {
                    /** @description Current resource revision for If-Match commands; invoices/contracts/tickets encode their version. Profile/account may use a revision derived from updatedAt. */
                    ETag?: string;
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: components["schemas"]["BillingPeriod"];
                    };
                };
            };
            401: components["responses"]["Error401"];
            403: components["responses"]["Error403"];
            404: components["responses"]["Error404"];
            409: components["responses"]["Error409"];
            412: components["responses"]["Error412"];
            422: components["responses"]["Error422"];
            428: components["responses"]["Error428"];
            429: components["responses"]["Error429"];
        };
    };
    deleteBillingPeriod: {
        parameters: {
            query?: never;
            header: {
                "Idempotency-Key": components["parameters"]["IdempotencyKey"];
                /** @description ETag/version from the current representation; stale returns 412. */
                "If-Match": components["parameters"]["IfMatch"];
            };
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Success */
            200: {
                headers: {
                    /** @description Current resource revision for If-Match commands; invoices/contracts/tickets encode their version. Profile/account may use a revision derived from updatedAt. */
                    ETag?: string;
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: components["schemas"]["Job"];
                    };
                };
            };
            401: components["responses"]["Error401"];
            403: components["responses"]["Error403"];
            404: components["responses"]["Error404"];
            409: components["responses"]["Error409"];
            412: components["responses"]["Error412"];
            422: components["responses"]["Error422"];
            428: components["responses"]["Error428"];
            429: components["responses"]["Error429"];
        };
    };
    updateBillingPeriod: {
        parameters: {
            query?: never;
            header: {
                "Idempotency-Key": components["parameters"]["IdempotencyKey"];
                /** @description ETag/version from the current representation; stale returns 412. */
                "If-Match": components["parameters"]["IfMatch"];
            };
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["BillingPeriodInput"];
            };
        };
        responses: {
            /** @description Success */
            200: {
                headers: {
                    /** @description Current resource revision for If-Match commands; invoices/contracts/tickets encode their version. Profile/account may use a revision derived from updatedAt. */
                    ETag?: string;
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: components["schemas"]["BillingPeriod"];
                    };
                };
            };
            401: components["responses"]["Error401"];
            403: components["responses"]["Error403"];
            404: components["responses"]["Error404"];
            409: components["responses"]["Error409"];
            412: components["responses"]["Error412"];
            422: components["responses"]["Error422"];
            428: components["responses"]["Error428"];
            429: components["responses"]["Error429"];
        };
    };
    listTicketCategory: {
        parameters: {
            query?: {
                limit?: components["parameters"]["Limit"];
                cursor?: components["parameters"]["Cursor"];
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Success */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: components["schemas"]["TicketCategory"][];
                        page?: components["schemas"]["Pagination"];
                    };
                };
            };
            401: components["responses"]["Error401"];
            403: components["responses"]["Error403"];
            404: components["responses"]["Error404"];
            409: components["responses"]["Error409"];
            412: components["responses"]["Error412"];
            422: components["responses"]["Error422"];
            428: components["responses"]["Error428"];
            429: components["responses"]["Error429"];
        };
    };
    createTicketCategory: {
        parameters: {
            query?: never;
            header: {
                "Idempotency-Key": components["parameters"]["IdempotencyKey"];
            };
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["TicketCategoryCreateInput"];
            };
        };
        responses: {
            /** @description Success */
            201: {
                headers: {
                    /** @description Current resource revision for If-Match commands; invoices/contracts/tickets encode their version. Profile/account may use a revision derived from updatedAt. */
                    ETag?: string;
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: components["schemas"]["TicketCategory"];
                    };
                };
            };
            401: components["responses"]["Error401"];
            403: components["responses"]["Error403"];
            404: components["responses"]["Error404"];
            409: components["responses"]["Error409"];
            412: components["responses"]["Error412"];
            422: components["responses"]["Error422"];
            428: components["responses"]["Error428"];
            429: components["responses"]["Error429"];
        };
    };
    getTicketCategory: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Success */
            200: {
                headers: {
                    /** @description Current resource revision for If-Match commands; invoices/contracts/tickets encode their version. Profile/account may use a revision derived from updatedAt. */
                    ETag?: string;
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: components["schemas"]["TicketCategory"];
                    };
                };
            };
            401: components["responses"]["Error401"];
            403: components["responses"]["Error403"];
            404: components["responses"]["Error404"];
            409: components["responses"]["Error409"];
            412: components["responses"]["Error412"];
            422: components["responses"]["Error422"];
            428: components["responses"]["Error428"];
            429: components["responses"]["Error429"];
        };
    };
    deleteTicketCategory: {
        parameters: {
            query?: never;
            header: {
                "Idempotency-Key": components["parameters"]["IdempotencyKey"];
                /** @description ETag/version from the current representation; stale returns 412. */
                "If-Match": components["parameters"]["IfMatch"];
            };
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Success */
            200: {
                headers: {
                    /** @description Current resource revision for If-Match commands; invoices/contracts/tickets encode their version. Profile/account may use a revision derived from updatedAt. */
                    ETag?: string;
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: components["schemas"]["Job"];
                    };
                };
            };
            401: components["responses"]["Error401"];
            403: components["responses"]["Error403"];
            404: components["responses"]["Error404"];
            409: components["responses"]["Error409"];
            412: components["responses"]["Error412"];
            422: components["responses"]["Error422"];
            428: components["responses"]["Error428"];
            429: components["responses"]["Error429"];
        };
    };
    updateTicketCategory: {
        parameters: {
            query?: never;
            header: {
                "Idempotency-Key": components["parameters"]["IdempotencyKey"];
                /** @description ETag/version from the current representation; stale returns 412. */
                "If-Match": components["parameters"]["IfMatch"];
            };
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["TicketCategoryInput"];
            };
        };
        responses: {
            /** @description Success */
            200: {
                headers: {
                    /** @description Current resource revision for If-Match commands; invoices/contracts/tickets encode their version. Profile/account may use a revision derived from updatedAt. */
                    ETag?: string;
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: components["schemas"]["TicketCategory"];
                    };
                };
            };
            401: components["responses"]["Error401"];
            403: components["responses"]["Error403"];
            404: components["responses"]["Error404"];
            409: components["responses"]["Error409"];
            412: components["responses"]["Error412"];
            422: components["responses"]["Error422"];
            428: components["responses"]["Error428"];
            429: components["responses"]["Error429"];
        };
    };
    getRoomMatrix: {
        parameters: {
            query?: {
                limit?: components["parameters"]["Limit"];
                cursor?: components["parameters"]["Cursor"];
                /** @description Filter inside server-authorized scope only; never overrides role/ownership. */
                floorId?: string;
                /** @description Filter inside server-authorized scope only; never overrides role/ownership. */
                displayStatus?: "vacant" | "reserved" | "occupied" | "expiring" | "maintenance";
                /** @description Filter inside server-authorized scope only; never overrides role/ownership. */
                search?: string;
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Success */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: components["schemas"]["RoomMatrixItem"][];
                        page?: components["schemas"]["Pagination"];
                    };
                };
            };
            401: components["responses"]["Error401"];
            403: components["responses"]["Error403"];
            404: components["responses"]["Error404"];
            409: components["responses"]["Error409"];
            412: components["responses"]["Error412"];
            422: components["responses"]["Error422"];
            428: components["responses"]["Error428"];
            429: components["responses"]["Error429"];
        };
    };
    listResidents: {
        parameters: {
            query?: {
                limit?: components["parameters"]["Limit"];
                cursor?: components["parameters"]["Cursor"];
                /** @description Filter inside server-authorized scope only; never overrides role/ownership. */
                search?: string;
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Success */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: components["schemas"]["Resident"][];
                        page?: components["schemas"]["Pagination"];
                    };
                };
            };
            401: components["responses"]["Error401"];
            403: components["responses"]["Error403"];
            404: components["responses"]["Error404"];
            409: components["responses"]["Error409"];
            412: components["responses"]["Error412"];
            422: components["responses"]["Error422"];
            428: components["responses"]["Error428"];
            429: components["responses"]["Error429"];
        };
    };
    createResident: {
        parameters: {
            query?: never;
            header: {
                "Idempotency-Key": components["parameters"]["IdempotencyKey"];
            };
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["ResidentCreate"];
            };
        };
        responses: {
            /** @description Success */
            201: {
                headers: {
                    /** @description Current resource revision for If-Match commands; invoices/contracts/tickets encode their version. Profile/account may use a revision derived from updatedAt. */
                    ETag?: string;
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: components["schemas"]["Resident"];
                    };
                };
            };
            401: components["responses"]["Error401"];
            403: components["responses"]["Error403"];
            404: components["responses"]["Error404"];
            409: components["responses"]["Error409"];
            412: components["responses"]["Error412"];
            422: components["responses"]["Error422"];
            428: components["responses"]["Error428"];
            429: components["responses"]["Error429"];
        };
    };
    getResident: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Success */
            200: {
                headers: {
                    /** @description Current resource revision for If-Match commands; invoices/contracts/tickets encode their version. Profile/account may use a revision derived from updatedAt. */
                    ETag?: string;
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: components["schemas"]["Resident"];
                    };
                };
            };
            401: components["responses"]["Error401"];
            403: components["responses"]["Error403"];
            404: components["responses"]["Error404"];
            409: components["responses"]["Error409"];
            412: components["responses"]["Error412"];
            422: components["responses"]["Error422"];
            428: components["responses"]["Error428"];
            429: components["responses"]["Error429"];
        };
    };
    deleteUnreferencedResident: {
        parameters: {
            query?: never;
            header: {
                "Idempotency-Key": components["parameters"]["IdempotencyKey"];
                /** @description ETag/version from the current representation; stale returns 412. */
                "If-Match": components["parameters"]["IfMatch"];
            };
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Success */
            200: {
                headers: {
                    /** @description Current resource revision for If-Match commands; invoices/contracts/tickets encode their version. Profile/account may use a revision derived from updatedAt. */
                    ETag?: string;
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: components["schemas"]["Job"];
                    };
                };
            };
            401: components["responses"]["Error401"];
            403: components["responses"]["Error403"];
            404: components["responses"]["Error404"];
            409: components["responses"]["Error409"];
            412: components["responses"]["Error412"];
            422: components["responses"]["Error422"];
            428: components["responses"]["Error428"];
            429: components["responses"]["Error429"];
        };
    };
    updateResidentRecord: {
        parameters: {
            query?: never;
            header: {
                "Idempotency-Key": components["parameters"]["IdempotencyKey"];
                /** @description ETag/version from the current representation; stale returns 412. */
                "If-Match": components["parameters"]["IfMatch"];
            };
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["ResidentPatch"];
            };
        };
        responses: {
            /** @description Success */
            200: {
                headers: {
                    /** @description Current resource revision for If-Match commands; invoices/contracts/tickets encode their version. Profile/account may use a revision derived from updatedAt. */
                    ETag?: string;
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: components["schemas"]["Resident"];
                    };
                };
            };
            401: components["responses"]["Error401"];
            403: components["responses"]["Error403"];
            404: components["responses"]["Error404"];
            409: components["responses"]["Error409"];
            412: components["responses"]["Error412"];
            422: components["responses"]["Error422"];
            428: components["responses"]["Error428"];
            429: components["responses"]["Error429"];
        };
    };
    listReservations: {
        parameters: {
            query?: {
                limit?: components["parameters"]["Limit"];
                cursor?: components["parameters"]["Cursor"];
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Success */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: components["schemas"]["Reservation"][];
                        page?: components["schemas"]["Pagination"];
                    };
                };
            };
            401: components["responses"]["Error401"];
            403: components["responses"]["Error403"];
            404: components["responses"]["Error404"];
            409: components["responses"]["Error409"];
            412: components["responses"]["Error412"];
            422: components["responses"]["Error422"];
            428: components["responses"]["Error428"];
            429: components["responses"]["Error429"];
        };
    };
    createReservation: {
        parameters: {
            query?: never;
            header: {
                "Idempotency-Key": components["parameters"]["IdempotencyKey"];
            };
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["ReservationInput"];
            };
        };
        responses: {
            /** @description Success */
            201: {
                headers: {
                    /** @description Current resource revision for If-Match commands; invoices/contracts/tickets encode their version. Profile/account may use a revision derived from updatedAt. */
                    ETag?: string;
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: components["schemas"]["Reservation"];
                    };
                };
            };
            401: components["responses"]["Error401"];
            403: components["responses"]["Error403"];
            404: components["responses"]["Error404"];
            409: components["responses"]["Error409"];
            412: components["responses"]["Error412"];
            422: components["responses"]["Error422"];
            428: components["responses"]["Error428"];
            429: components["responses"]["Error429"];
        };
    };
    confirmReservationDeposit: {
        parameters: {
            query?: never;
            header: {
                "Idempotency-Key": components["parameters"]["IdempotencyKey"];
                /** @description ETag/version from the current representation; stale returns 412. */
                "If-Match": components["parameters"]["IfMatch"];
            };
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["ReservationConfirmation"];
            };
        };
        responses: {
            /** @description Success */
            200: {
                headers: {
                    /** @description Current resource revision for If-Match commands; invoices/contracts/tickets encode their version. Profile/account may use a revision derived from updatedAt. */
                    ETag?: string;
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: components["schemas"]["Reservation"];
                    };
                };
            };
            401: components["responses"]["Error401"];
            403: components["responses"]["Error403"];
            404: components["responses"]["Error404"];
            409: components["responses"]["Error409"];
            412: components["responses"]["Error412"];
            422: components["responses"]["Error422"];
            428: components["responses"]["Error428"];
            429: components["responses"]["Error429"];
        };
    };
    cancelReservation: {
        parameters: {
            query?: never;
            header: {
                "Idempotency-Key": components["parameters"]["IdempotencyKey"];
                /** @description ETag/version from the current representation; stale returns 412. */
                "If-Match": components["parameters"]["IfMatch"];
            };
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["ReasonInput"];
            };
        };
        responses: {
            /** @description Success */
            200: {
                headers: {
                    /** @description Current resource revision for If-Match commands; invoices/contracts/tickets encode their version. Profile/account may use a revision derived from updatedAt. */
                    ETag?: string;
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: components["schemas"]["Reservation"];
                    };
                };
            };
            401: components["responses"]["Error401"];
            403: components["responses"]["Error403"];
            404: components["responses"]["Error404"];
            409: components["responses"]["Error409"];
            412: components["responses"]["Error412"];
            422: components["responses"]["Error422"];
            428: components["responses"]["Error428"];
            429: components["responses"]["Error429"];
        };
    };
    listContracts: {
        parameters: {
            query?: {
                limit?: components["parameters"]["Limit"];
                cursor?: components["parameters"]["Cursor"];
                /** @description Filter inside server-authorized scope only; never overrides role/ownership. */
                roomId?: string;
                /** @description Filter inside server-authorized scope only; never overrides role/ownership. */
                residentId?: string;
                /** @description Filter inside server-authorized scope only; never overrides role/ownership. */
                status?: components["schemas"]["ContractStatus"];
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Success */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: components["schemas"]["Contract"][];
                        page?: components["schemas"]["Pagination"];
                    };
                };
            };
            401: components["responses"]["Error401"];
            403: components["responses"]["Error403"];
            404: components["responses"]["Error404"];
            409: components["responses"]["Error409"];
            412: components["responses"]["Error412"];
            422: components["responses"]["Error422"];
            428: components["responses"]["Error428"];
            429: components["responses"]["Error429"];
        };
    };
    createContractBundle: {
        parameters: {
            query?: never;
            header: {
                "Idempotency-Key": components["parameters"]["IdempotencyKey"];
            };
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["ContractCreate"];
            };
        };
        responses: {
            /** @description Success */
            201: {
                headers: {
                    /** @description Current resource revision for If-Match commands; invoices/contracts/tickets encode their version. Profile/account may use a revision derived from updatedAt. */
                    ETag?: string;
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: components["schemas"]["Contract"];
                    };
                };
            };
            401: components["responses"]["Error401"];
            403: components["responses"]["Error403"];
            404: components["responses"]["Error404"];
            409: components["responses"]["Error409"];
            412: components["responses"]["Error412"];
            422: components["responses"]["Error422"];
            428: components["responses"]["Error428"];
            429: components["responses"]["Error429"];
        };
    };
    getContract: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Success */
            200: {
                headers: {
                    /** @description Current resource revision for If-Match commands; invoices/contracts/tickets encode their version. Profile/account may use a revision derived from updatedAt. */
                    ETag?: string;
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: components["schemas"]["Contract"];
                    };
                };
            };
            401: components["responses"]["Error401"];
            403: components["responses"]["Error403"];
            404: components["responses"]["Error404"];
            409: components["responses"]["Error409"];
            412: components["responses"]["Error412"];
            422: components["responses"]["Error422"];
            428: components["responses"]["Error428"];
            429: components["responses"]["Error429"];
        };
    };
    deleteUnreferencedDraftContract: {
        parameters: {
            query?: never;
            header: {
                "Idempotency-Key": components["parameters"]["IdempotencyKey"];
                /** @description ETag/version from the current representation; stale returns 412. */
                "If-Match": components["parameters"]["IfMatch"];
            };
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Success */
            200: {
                headers: {
                    /** @description Current resource revision for If-Match commands; invoices/contracts/tickets encode their version. Profile/account may use a revision derived from updatedAt. */
                    ETag?: string;
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: components["schemas"]["Job"];
                    };
                };
            };
            401: components["responses"]["Error401"];
            403: components["responses"]["Error403"];
            404: components["responses"]["Error404"];
            409: components["responses"]["Error409"];
            412: components["responses"]["Error412"];
            422: components["responses"]["Error422"];
            428: components["responses"]["Error428"];
            429: components["responses"]["Error429"];
        };
    };
    updateContract: {
        parameters: {
            query?: never;
            header: {
                "Idempotency-Key": components["parameters"]["IdempotencyKey"];
                /** @description ETag/version from the current representation; stale returns 412. */
                "If-Match": components["parameters"]["IfMatch"];
            };
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["ContractPatch"];
            };
        };
        responses: {
            /** @description Success */
            200: {
                headers: {
                    /** @description Current resource revision for If-Match commands; invoices/contracts/tickets encode their version. Profile/account may use a revision derived from updatedAt. */
                    ETag?: string;
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: components["schemas"]["Contract"];
                    };
                };
            };
            401: components["responses"]["Error401"];
            403: components["responses"]["Error403"];
            404: components["responses"]["Error404"];
            409: components["responses"]["Error409"];
            412: components["responses"]["Error412"];
            422: components["responses"]["Error422"];
            428: components["responses"]["Error428"];
            429: components["responses"]["Error429"];
        };
    };
    getContractPdf: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Success */
            200: {
                headers: {
                    /** @description Current resource revision for If-Match commands; invoices/contracts/tickets encode their version. Profile/account may use a revision derived from updatedAt. */
                    ETag?: string;
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: components["schemas"]["Download"];
                    };
                };
            };
            401: components["responses"]["Error401"];
            403: components["responses"]["Error403"];
            404: components["responses"]["Error404"];
            409: components["responses"]["Error409"];
            412: components["responses"]["Error412"];
            422: components["responses"]["Error422"];
            428: components["responses"]["Error428"];
            429: components["responses"]["Error429"];
        };
    };
    activateContract: {
        parameters: {
            query?: never;
            header: {
                "Idempotency-Key": components["parameters"]["IdempotencyKey"];
                /** @description ETag/version from the current representation; stale returns 412. */
                "If-Match": components["parameters"]["IfMatch"];
            };
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["ReasonInput"];
            };
        };
        responses: {
            /** @description Success */
            200: {
                headers: {
                    /** @description Current resource revision for If-Match commands; invoices/contracts/tickets encode their version. Profile/account may use a revision derived from updatedAt. */
                    ETag?: string;
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: components["schemas"]["Contract"];
                    };
                };
            };
            401: components["responses"]["Error401"];
            403: components["responses"]["Error403"];
            404: components["responses"]["Error404"];
            409: components["responses"]["Error409"];
            412: components["responses"]["Error412"];
            422: components["responses"]["Error422"];
            428: components["responses"]["Error428"];
            429: components["responses"]["Error429"];
        };
    };
    renewContract: {
        parameters: {
            query?: never;
            header: {
                "Idempotency-Key": components["parameters"]["IdempotencyKey"];
                /** @description ETag/version from the current representation; stale returns 412. */
                "If-Match": components["parameters"]["IfMatch"];
            };
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["ContractRenewalInput"];
            };
        };
        responses: {
            /** @description Success */
            200: {
                headers: {
                    /** @description Current resource revision for If-Match commands; invoices/contracts/tickets encode their version. Profile/account may use a revision derived from updatedAt. */
                    ETag?: string;
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: components["schemas"]["Contract"];
                    };
                };
            };
            401: components["responses"]["Error401"];
            403: components["responses"]["Error403"];
            404: components["responses"]["Error404"];
            409: components["responses"]["Error409"];
            412: components["responses"]["Error412"];
            422: components["responses"]["Error422"];
            428: components["responses"]["Error428"];
            429: components["responses"]["Error429"];
        };
    };
    terminateContract: {
        parameters: {
            query?: never;
            header: {
                "Idempotency-Key": components["parameters"]["IdempotencyKey"];
                /** @description ETag/version from the current representation; stale returns 412. */
                "If-Match": components["parameters"]["IfMatch"];
            };
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["ReasonInput"];
            };
        };
        responses: {
            /** @description Success */
            200: {
                headers: {
                    /** @description Current resource revision for If-Match commands; invoices/contracts/tickets encode their version. Profile/account may use a revision derived from updatedAt. */
                    ETag?: string;
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: components["schemas"]["Contract"];
                    };
                };
            };
            401: components["responses"]["Error401"];
            403: components["responses"]["Error403"];
            404: components["responses"]["Error404"];
            409: components["responses"]["Error409"];
            412: components["responses"]["Error412"];
            422: components["responses"]["Error422"];
            428: components["responses"]["Error428"];
            429: components["responses"]["Error429"];
        };
    };
    recordContractDeposit: {
        parameters: {
            query?: never;
            header: {
                "Idempotency-Key": components["parameters"]["IdempotencyKey"];
            };
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["DepositInput"];
            };
        };
        responses: {
            /** @description Success */
            200: {
                headers: {
                    /** @description Current resource revision for If-Match commands; invoices/contracts/tickets encode their version. Profile/account may use a revision derived from updatedAt. */
                    ETag?: string;
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: components["schemas"]["DepositMovement"];
                    };
                };
            };
            401: components["responses"]["Error401"];
            403: components["responses"]["Error403"];
            404: components["responses"]["Error404"];
            409: components["responses"]["Error409"];
            412: components["responses"]["Error412"];
            422: components["responses"]["Error422"];
            428: components["responses"]["Error428"];
            429: components["responses"]["Error429"];
        };
    };
    prepareSettlement: {
        parameters: {
            query?: never;
            header: {
                "Idempotency-Key": components["parameters"]["IdempotencyKey"];
            };
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["SettlementInput"];
            };
        };
        responses: {
            /** @description Success */
            201: {
                headers: {
                    /** @description Current resource revision for If-Match commands; invoices/contracts/tickets encode their version. Profile/account may use a revision derived from updatedAt. */
                    ETag?: string;
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: components["schemas"]["Settlement"];
                    };
                };
            };
            401: components["responses"]["Error401"];
            403: components["responses"]["Error403"];
            404: components["responses"]["Error404"];
            409: components["responses"]["Error409"];
            412: components["responses"]["Error412"];
            422: components["responses"]["Error422"];
            428: components["responses"]["Error428"];
            429: components["responses"]["Error429"];
        };
    };
    getSettlement: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Success */
            200: {
                headers: {
                    /** @description Current resource revision for If-Match commands; invoices/contracts/tickets encode their version. Profile/account may use a revision derived from updatedAt. */
                    ETag?: string;
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: components["schemas"]["Settlement"];
                    };
                };
            };
            401: components["responses"]["Error401"];
            403: components["responses"]["Error403"];
            404: components["responses"]["Error404"];
            409: components["responses"]["Error409"];
            412: components["responses"]["Error412"];
            422: components["responses"]["Error422"];
            428: components["responses"]["Error428"];
            429: components["responses"]["Error429"];
        };
    };
    confirmSettlement: {
        parameters: {
            query?: never;
            header: {
                "Idempotency-Key": components["parameters"]["IdempotencyKey"];
                /** @description ETag/version from the current representation; stale returns 412. */
                "If-Match": components["parameters"]["IfMatch"];
            };
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["ReasonInput"];
            };
        };
        responses: {
            /** @description Success */
            200: {
                headers: {
                    /** @description Current resource revision for If-Match commands; invoices/contracts/tickets encode their version. Profile/account may use a revision derived from updatedAt. */
                    ETag?: string;
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: components["schemas"]["Settlement"];
                    };
                };
            };
            401: components["responses"]["Error401"];
            403: components["responses"]["Error403"];
            404: components["responses"]["Error404"];
            409: components["responses"]["Error409"];
            412: components["responses"]["Error412"];
            422: components["responses"]["Error422"];
            428: components["responses"]["Error428"];
            429: components["responses"]["Error429"];
        };
    };
    listManualReadings: {
        parameters: {
            query?: {
                limit?: components["parameters"]["Limit"];
                cursor?: components["parameters"]["Cursor"];
                /** @description Filter inside server-authorized scope only; never overrides role/ownership. */
                roomId?: string;
                /** @description Filter inside server-authorized scope only; never overrides role/ownership. */
                utility?: components["schemas"]["UtilityType"];
                /** @description Filter inside server-authorized scope only; never overrides role/ownership. */
                billingPeriodId?: string;
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Success */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: components["schemas"]["ManualMeterReading"][];
                        page?: components["schemas"]["Pagination"];
                    };
                };
            };
            401: components["responses"]["Error401"];
            403: components["responses"]["Error403"];
            404: components["responses"]["Error404"];
            409: components["responses"]["Error409"];
            412: components["responses"]["Error412"];
            422: components["responses"]["Error422"];
            428: components["responses"]["Error428"];
            429: components["responses"]["Error429"];
        };
    };
    recordManualReading: {
        parameters: {
            query?: never;
            header: {
                "Idempotency-Key": components["parameters"]["IdempotencyKey"];
            };
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["ManualReadingInput"];
            };
        };
        responses: {
            /** @description Success */
            201: {
                headers: {
                    /** @description Current resource revision for If-Match commands; invoices/contracts/tickets encode their version. Profile/account may use a revision derived from updatedAt. */
                    ETag?: string;
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: components["schemas"]["ManualMeterReading"];
                    };
                };
            };
            401: components["responses"]["Error401"];
            403: components["responses"]["Error403"];
            404: components["responses"]["Error404"];
            409: components["responses"]["Error409"];
            412: components["responses"]["Error412"];
            422: components["responses"]["Error422"];
            428: components["responses"]["Error428"];
            429: components["responses"]["Error429"];
        };
    };
    getManualReading: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Success */
            200: {
                headers: {
                    /** @description Current resource revision for If-Match commands; invoices/contracts/tickets encode their version. Profile/account may use a revision derived from updatedAt. */
                    ETag?: string;
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: components["schemas"]["ManualMeterReading"];
                    };
                };
            };
            401: components["responses"]["Error401"];
            403: components["responses"]["Error403"];
            404: components["responses"]["Error404"];
            409: components["responses"]["Error409"];
            412: components["responses"]["Error412"];
            422: components["responses"]["Error422"];
            428: components["responses"]["Error428"];
            429: components["responses"]["Error429"];
        };
    };
    correctUnusedManualReading: {
        parameters: {
            query?: never;
            header: {
                "Idempotency-Key": components["parameters"]["IdempotencyKey"];
                /** @description ETag/version from the current representation; stale returns 412. */
                "If-Match": components["parameters"]["IfMatch"];
            };
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["ManualReadingInput"];
            };
        };
        responses: {
            /** @description Success */
            200: {
                headers: {
                    /** @description Current resource revision for If-Match commands; invoices/contracts/tickets encode their version. Profile/account may use a revision derived from updatedAt. */
                    ETag?: string;
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: components["schemas"]["ManualMeterReading"];
                    };
                };
            };
            401: components["responses"]["Error401"];
            403: components["responses"]["Error403"];
            404: components["responses"]["Error404"];
            409: components["responses"]["Error409"];
            412: components["responses"]["Error412"];
            422: components["responses"]["Error422"];
            428: components["responses"]["Error428"];
            429: components["responses"]["Error429"];
        };
    };
    issueInvoiceBatch: {
        parameters: {
            query?: never;
            header: {
                "Idempotency-Key": components["parameters"]["IdempotencyKey"];
            };
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["InvoiceBatchInput"];
            };
        };
        responses: {
            /** @description Success */
            202: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: components["schemas"]["InvoiceBatch"];
                    };
                };
            };
            401: components["responses"]["Error401"];
            403: components["responses"]["Error403"];
            404: components["responses"]["Error404"];
            409: components["responses"]["Error409"];
            412: components["responses"]["Error412"];
            422: components["responses"]["Error422"];
            428: components["responses"]["Error428"];
            429: components["responses"]["Error429"];
        };
    };
    getInvoiceBatch: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Success */
            200: {
                headers: {
                    /** @description Current resource revision for If-Match commands; invoices/contracts/tickets encode their version. Profile/account may use a revision derived from updatedAt. */
                    ETag?: string;
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: components["schemas"]["InvoiceBatch"];
                    };
                };
            };
            401: components["responses"]["Error401"];
            403: components["responses"]["Error403"];
            404: components["responses"]["Error404"];
            409: components["responses"]["Error409"];
            412: components["responses"]["Error412"];
            422: components["responses"]["Error422"];
            428: components["responses"]["Error428"];
            429: components["responses"]["Error429"];
        };
    };
    listInvoices: {
        parameters: {
            query?: {
                limit?: components["parameters"]["Limit"];
                cursor?: components["parameters"]["Cursor"];
                /** @description Filter inside server-authorized scope only; never overrides role/ownership. */
                roomId?: string;
                /** @description Filter inside server-authorized scope only; never overrides role/ownership. */
                billingPeriodId?: string;
                /** @description Filter inside server-authorized scope only; never overrides role/ownership. */
                status?: components["schemas"]["InvoiceStatus"];
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Success */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: components["schemas"]["Invoice"][];
                        page?: components["schemas"]["Pagination"];
                    };
                };
            };
            401: components["responses"]["Error401"];
            403: components["responses"]["Error403"];
            404: components["responses"]["Error404"];
            409: components["responses"]["Error409"];
            412: components["responses"]["Error412"];
            422: components["responses"]["Error422"];
            428: components["responses"]["Error428"];
            429: components["responses"]["Error429"];
        };
    };
    getInvoice: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Success */
            200: {
                headers: {
                    /** @description Current resource revision for If-Match commands; invoices/contracts/tickets encode their version. Profile/account may use a revision derived from updatedAt. */
                    ETag?: string;
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: components["schemas"]["Invoice"];
                    };
                };
            };
            401: components["responses"]["Error401"];
            403: components["responses"]["Error403"];
            404: components["responses"]["Error404"];
            409: components["responses"]["Error409"];
            412: components["responses"]["Error412"];
            422: components["responses"]["Error422"];
            428: components["responses"]["Error428"];
            429: components["responses"]["Error429"];
        };
    };
    listInvoiceLines: {
        parameters: {
            query?: {
                limit?: components["parameters"]["Limit"];
                cursor?: components["parameters"]["Cursor"];
            };
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Success */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: components["schemas"]["InvoiceLine"][];
                        page?: components["schemas"]["Pagination"];
                    };
                };
            };
            401: components["responses"]["Error401"];
            403: components["responses"]["Error403"];
            404: components["responses"]["Error404"];
            409: components["responses"]["Error409"];
            412: components["responses"]["Error412"];
            422: components["responses"]["Error422"];
            428: components["responses"]["Error428"];
            429: components["responses"]["Error429"];
        };
    };
    downloadInvoicePdf: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Success */
            200: {
                headers: {
                    /** @description Current resource revision for If-Match commands; invoices/contracts/tickets encode their version. Profile/account may use a revision derived from updatedAt. */
                    ETag?: string;
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: components["schemas"]["Download"];
                    };
                };
            };
            401: components["responses"]["Error401"];
            403: components["responses"]["Error403"];
            404: components["responses"]["Error404"];
            409: components["responses"]["Error409"];
            412: components["responses"]["Error412"];
            422: components["responses"]["Error422"];
            428: components["responses"]["Error428"];
            429: components["responses"]["Error429"];
        };
    };
    voidUnpaidInvoice: {
        parameters: {
            query?: never;
            header: {
                "Idempotency-Key": components["parameters"]["IdempotencyKey"];
                /** @description ETag/version from the current representation; stale returns 412. */
                "If-Match": components["parameters"]["IfMatch"];
            };
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["ReasonInput"];
            };
        };
        responses: {
            /** @description Success */
            200: {
                headers: {
                    /** @description Current resource revision for If-Match commands; invoices/contracts/tickets encode their version. Profile/account may use a revision derived from updatedAt. */
                    ETag?: string;
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: components["schemas"]["Invoice"];
                    };
                };
            };
            401: components["responses"]["Error401"];
            403: components["responses"]["Error403"];
            404: components["responses"]["Error404"];
            409: components["responses"]["Error409"];
            412: components["responses"]["Error412"];
            422: components["responses"]["Error422"];
            428: components["responses"]["Error428"];
            429: components["responses"]["Error429"];
        };
    };
    recordManualPayment: {
        parameters: {
            query?: never;
            header: {
                "Idempotency-Key": components["parameters"]["IdempotencyKey"];
                /** @description ETag/version from the current representation; stale returns 412. */
                "If-Match": components["parameters"]["IfMatch"];
            };
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["ManualPaymentInput"];
            };
        };
        responses: {
            /** @description Success */
            201: {
                headers: {
                    /** @description Current resource revision for If-Match commands; invoices/contracts/tickets encode their version. Profile/account may use a revision derived from updatedAt. */
                    ETag?: string;
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: components["schemas"]["Payment"];
                    };
                };
            };
            401: components["responses"]["Error401"];
            403: components["responses"]["Error403"];
            404: components["responses"]["Error404"];
            409: components["responses"]["Error409"];
            412: components["responses"]["Error412"];
            422: components["responses"]["Error422"];
            428: components["responses"]["Error428"];
            429: components["responses"]["Error429"];
        };
    };
    listInvoicePayments: {
        parameters: {
            query?: {
                limit?: components["parameters"]["Limit"];
                cursor?: components["parameters"]["Cursor"];
            };
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Success */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: components["schemas"]["Payment"][];
                        page?: components["schemas"]["Pagination"];
                    };
                };
            };
            401: components["responses"]["Error401"];
            403: components["responses"]["Error403"];
            404: components["responses"]["Error404"];
            409: components["responses"]["Error409"];
            412: components["responses"]["Error412"];
            422: components["responses"]["Error422"];
            428: components["responses"]["Error428"];
            429: components["responses"]["Error429"];
        };
    };
    listDebts: {
        parameters: {
            query?: {
                limit?: components["parameters"]["Limit"];
                cursor?: components["parameters"]["Cursor"];
                /** @description Filter inside server-authorized scope only; never overrides role/ownership. */
                roomId?: string;
                /** @description Filter inside server-authorized scope only; never overrides role/ownership. */
                overdueOnly?: boolean;
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Success */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: components["schemas"]["Invoice"][];
                        page?: components["schemas"]["Pagination"];
                    };
                };
            };
            401: components["responses"]["Error401"];
            403: components["responses"]["Error403"];
            404: components["responses"]["Error404"];
            409: components["responses"]["Error409"];
            412: components["responses"]["Error412"];
            422: components["responses"]["Error422"];
            428: components["responses"]["Error428"];
            429: components["responses"]["Error429"];
        };
    };
    sendDebtReminders: {
        parameters: {
            query?: never;
            header: {
                "Idempotency-Key": components["parameters"]["IdempotencyKey"];
            };
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["ReasonInput"];
            };
        };
        responses: {
            /** @description Success */
            202: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: components["schemas"]["Job"];
                    };
                };
            };
            401: components["responses"]["Error401"];
            403: components["responses"]["Error403"];
            404: components["responses"]["Error404"];
            409: components["responses"]["Error409"];
            412: components["responses"]["Error412"];
            422: components["responses"]["Error422"];
            428: components["responses"]["Error428"];
            429: components["responses"]["Error429"];
        };
    };
    listPaymentExceptions: {
        parameters: {
            query?: {
                limit?: components["parameters"]["Limit"];
                cursor?: components["parameters"]["Cursor"];
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Success */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: components["schemas"]["PaymentException"][];
                        page?: components["schemas"]["Pagination"];
                    };
                };
            };
            401: components["responses"]["Error401"];
            403: components["responses"]["Error403"];
            404: components["responses"]["Error404"];
            409: components["responses"]["Error409"];
            412: components["responses"]["Error412"];
            422: components["responses"]["Error422"];
            428: components["responses"]["Error428"];
            429: components["responses"]["Error429"];
        };
    };
    resolvePaymentException: {
        parameters: {
            query?: never;
            header: {
                "Idempotency-Key": components["parameters"]["IdempotencyKey"];
                /** @description ETag/version from the current representation; stale returns 412. */
                "If-Match": components["parameters"]["IfMatch"];
            };
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["ReasonInput"];
            };
        };
        responses: {
            /** @description Success */
            200: {
                headers: {
                    /** @description Current resource revision for If-Match commands; invoices/contracts/tickets encode their version. Profile/account may use a revision derived from updatedAt. */
                    ETag?: string;
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: components["schemas"]["PaymentException"];
                    };
                };
            };
            401: components["responses"]["Error401"];
            403: components["responses"]["Error403"];
            404: components["responses"]["Error404"];
            409: components["responses"]["Error409"];
            412: components["responses"]["Error412"];
            422: components["responses"]["Error422"];
            428: components["responses"]["Error428"];
            429: components["responses"]["Error429"];
        };
    };
    listCashLedger: {
        parameters: {
            query?: {
                limit?: components["parameters"]["Limit"];
                cursor?: components["parameters"]["Cursor"];
                /** @description Filter inside server-authorized scope only; never overrides role/ownership. */
                from?: string;
                /** @description Filter inside server-authorized scope only; never overrides role/ownership. */
                to?: string;
                /** @description Filter inside server-authorized scope only; never overrides role/ownership. */
                direction?: "income" | "expense";
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Success */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: components["schemas"]["CashLedgerEntry"][];
                        page?: components["schemas"]["Pagination"];
                    };
                };
            };
            401: components["responses"]["Error401"];
            403: components["responses"]["Error403"];
            404: components["responses"]["Error404"];
            409: components["responses"]["Error409"];
            412: components["responses"]["Error412"];
            422: components["responses"]["Error422"];
            428: components["responses"]["Error428"];
            429: components["responses"]["Error429"];
        };
    };
    recordCashEntry: {
        parameters: {
            query?: never;
            header: {
                "Idempotency-Key": components["parameters"]["IdempotencyKey"];
            };
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["CashEntryInput"];
            };
        };
        responses: {
            /** @description Success */
            201: {
                headers: {
                    /** @description Current resource revision for If-Match commands; invoices/contracts/tickets encode their version. Profile/account may use a revision derived from updatedAt. */
                    ETag?: string;
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: components["schemas"]["CashLedgerEntry"];
                    };
                };
            };
            401: components["responses"]["Error401"];
            403: components["responses"]["Error403"];
            404: components["responses"]["Error404"];
            409: components["responses"]["Error409"];
            412: components["responses"]["Error412"];
            422: components["responses"]["Error422"];
            428: components["responses"]["Error428"];
            429: components["responses"]["Error429"];
        };
    };
    getMonthlyFinancialReport: {
        parameters: {
            query: {
                from: string;
                to: string;
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Success */
            200: {
                headers: {
                    /** @description Current resource revision for If-Match commands; invoices/contracts/tickets encode their version. Profile/account may use a revision derived from updatedAt. */
                    ETag?: string;
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: components["schemas"]["FinancialReport"];
                    };
                };
            };
            401: components["responses"]["Error401"];
            403: components["responses"]["Error403"];
            404: components["responses"]["Error404"];
            409: components["responses"]["Error409"];
            412: components["responses"]["Error412"];
            422: components["responses"]["Error422"];
            428: components["responses"]["Error428"];
            429: components["responses"]["Error429"];
        };
    };
    getOccupancyReport: {
        parameters: {
            query: {
                from: string;
                to: string;
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Success */
            200: {
                headers: {
                    /** @description Current resource revision for If-Match commands; invoices/contracts/tickets encode their version. Profile/account may use a revision derived from updatedAt. */
                    ETag?: string;
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: components["schemas"]["OccupancyReport"];
                    };
                };
            };
            401: components["responses"]["Error401"];
            403: components["responses"]["Error403"];
            404: components["responses"]["Error404"];
            409: components["responses"]["Error409"];
            412: components["responses"]["Error412"];
            422: components["responses"]["Error422"];
            428: components["responses"]["Error428"];
            429: components["responses"]["Error429"];
        };
    };
    requestRestrictedExport: {
        parameters: {
            query?: never;
            header: {
                "Idempotency-Key": components["parameters"]["IdempotencyKey"];
            };
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["ExportInput"];
            };
        };
        responses: {
            /** @description Success */
            202: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: components["schemas"]["ExportJob"];
                    };
                };
            };
            401: components["responses"]["Error401"];
            403: components["responses"]["Error403"];
            404: components["responses"]["Error404"];
            409: components["responses"]["Error409"];
            412: components["responses"]["Error412"];
            422: components["responses"]["Error422"];
            428: components["responses"]["Error428"];
            429: components["responses"]["Error429"];
        };
    };
    getRestrictedExport: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Success */
            200: {
                headers: {
                    /** @description Current resource revision for If-Match commands; invoices/contracts/tickets encode their version. Profile/account may use a revision derived from updatedAt. */
                    ETag?: string;
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: components["schemas"]["ExportJob"];
                    };
                };
            };
            401: components["responses"]["Error401"];
            403: components["responses"]["Error403"];
            404: components["responses"]["Error404"];
            409: components["responses"]["Error409"];
            412: components["responses"]["Error412"];
            422: components["responses"]["Error422"];
            428: components["responses"]["Error428"];
            429: components["responses"]["Error429"];
        };
    };
    listAuditEvents: {
        parameters: {
            query?: {
                limit?: components["parameters"]["Limit"];
                cursor?: components["parameters"]["Cursor"];
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Success */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: components["schemas"]["AuditEvent"][];
                        page?: components["schemas"]["Pagination"];
                    };
                };
            };
            401: components["responses"]["Error401"];
            403: components["responses"]["Error403"];
            404: components["responses"]["Error404"];
            409: components["responses"]["Error409"];
            412: components["responses"]["Error412"];
            422: components["responses"]["Error422"];
            428: components["responses"]["Error428"];
            429: components["responses"]["Error429"];
        };
    };
    listTickets: {
        parameters: {
            query?: {
                limit?: components["parameters"]["Limit"];
                cursor?: components["parameters"]["Cursor"];
                /** @description Filter inside server-authorized scope only; never overrides role/ownership. */
                roomId?: string;
                /** @description Filter inside server-authorized scope only; never overrides role/ownership. */
                status?: components["schemas"]["TicketStatus"];
                /** @description Filter inside server-authorized scope only; never overrides role/ownership. */
                urgency?: "low" | "normal" | "high" | "emergency";
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Success */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: components["schemas"]["Ticket"][];
                        page?: components["schemas"]["Pagination"];
                    };
                };
            };
            401: components["responses"]["Error401"];
            403: components["responses"]["Error403"];
            404: components["responses"]["Error404"];
            409: components["responses"]["Error409"];
            412: components["responses"]["Error412"];
            422: components["responses"]["Error422"];
            428: components["responses"]["Error428"];
            429: components["responses"]["Error429"];
        };
    };
    createTicket: {
        parameters: {
            query?: never;
            header: {
                "Idempotency-Key": components["parameters"]["IdempotencyKey"];
            };
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["TicketInput"];
            };
        };
        responses: {
            /** @description Success */
            201: {
                headers: {
                    /** @description Current resource revision for If-Match commands; invoices/contracts/tickets encode their version. Profile/account may use a revision derived from updatedAt. */
                    ETag?: string;
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: components["schemas"]["Ticket"];
                    };
                };
            };
            401: components["responses"]["Error401"];
            403: components["responses"]["Error403"];
            404: components["responses"]["Error404"];
            409: components["responses"]["Error409"];
            412: components["responses"]["Error412"];
            422: components["responses"]["Error422"];
            428: components["responses"]["Error428"];
            429: components["responses"]["Error429"];
        };
    };
    getTicket: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Success */
            200: {
                headers: {
                    /** @description Current resource revision for If-Match commands; invoices/contracts/tickets encode their version. Profile/account may use a revision derived from updatedAt. */
                    ETag?: string;
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: components["schemas"]["Ticket"];
                    };
                };
            };
            401: components["responses"]["Error401"];
            403: components["responses"]["Error403"];
            404: components["responses"]["Error404"];
            409: components["responses"]["Error409"];
            412: components["responses"]["Error412"];
            422: components["responses"]["Error422"];
            428: components["responses"]["Error428"];
            429: components["responses"]["Error429"];
        };
    };
    transitionTicket: {
        parameters: {
            query?: never;
            header: {
                "Idempotency-Key": components["parameters"]["IdempotencyKey"];
                /** @description ETag/version from the current representation; stale returns 412. */
                "If-Match": components["parameters"]["IfMatch"];
            };
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["TicketTransitionInput"];
            };
        };
        responses: {
            /** @description Success */
            200: {
                headers: {
                    /** @description Current resource revision for If-Match commands; invoices/contracts/tickets encode their version. Profile/account may use a revision derived from updatedAt. */
                    ETag?: string;
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: components["schemas"]["Ticket"];
                    };
                };
            };
            401: components["responses"]["Error401"];
            403: components["responses"]["Error403"];
            404: components["responses"]["Error404"];
            409: components["responses"]["Error409"];
            412: components["responses"]["Error412"];
            422: components["responses"]["Error422"];
            428: components["responses"]["Error428"];
            429: components["responses"]["Error429"];
        };
    };
    acceptOrReopenOwnTicket: {
        parameters: {
            query?: never;
            header: {
                "Idempotency-Key": components["parameters"]["IdempotencyKey"];
                /** @description ETag/version from the current representation; stale returns 412. */
                "If-Match": components["parameters"]["IfMatch"];
            };
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["TicketAcceptanceInput"];
            };
        };
        responses: {
            /** @description Success */
            200: {
                headers: {
                    /** @description Current resource revision for If-Match commands; invoices/contracts/tickets encode their version. Profile/account may use a revision derived from updatedAt. */
                    ETag?: string;
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: components["schemas"]["Ticket"];
                    };
                };
            };
            401: components["responses"]["Error401"];
            403: components["responses"]["Error403"];
            404: components["responses"]["Error404"];
            409: components["responses"]["Error409"];
            412: components["responses"]["Error412"];
            422: components["responses"]["Error422"];
            428: components["responses"]["Error428"];
            429: components["responses"]["Error429"];
        };
    };
    recordTicketCost: {
        parameters: {
            query?: never;
            header: {
                "Idempotency-Key": components["parameters"]["IdempotencyKey"];
            };
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["TicketCostInput"];
            };
        };
        responses: {
            /** @description Success */
            201: {
                headers: {
                    /** @description Current resource revision for If-Match commands; invoices/contracts/tickets encode their version. Profile/account may use a revision derived from updatedAt. */
                    ETag?: string;
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: components["schemas"]["TicketCost"];
                    };
                };
            };
            401: components["responses"]["Error401"];
            403: components["responses"]["Error403"];
            404: components["responses"]["Error404"];
            409: components["responses"]["Error409"];
            412: components["responses"]["Error412"];
            422: components["responses"]["Error422"];
            428: components["responses"]["Error428"];
            429: components["responses"]["Error429"];
        };
    };
    listTicketWorkLogs: {
        parameters: {
            query?: {
                limit?: components["parameters"]["Limit"];
                cursor?: components["parameters"]["Cursor"];
            };
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Success */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: components["schemas"]["TicketWorkLog"][];
                        page?: components["schemas"]["Pagination"];
                    };
                };
            };
            401: components["responses"]["Error401"];
            403: components["responses"]["Error403"];
            404: components["responses"]["Error404"];
            409: components["responses"]["Error409"];
            412: components["responses"]["Error412"];
            422: components["responses"]["Error422"];
            428: components["responses"]["Error428"];
            429: components["responses"]["Error429"];
        };
    };
    listAssignableOperators: {
        parameters: {
            query?: {
                limit?: components["parameters"]["Limit"];
                cursor?: components["parameters"]["Cursor"];
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Success */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: components["schemas"]["TicketAssignee"][];
                        page?: components["schemas"]["Pagination"];
                    };
                };
            };
            401: components["responses"]["Error401"];
            403: components["responses"]["Error403"];
            404: components["responses"]["Error404"];
            409: components["responses"]["Error409"];
            412: components["responses"]["Error412"];
            422: components["responses"]["Error422"];
            428: components["responses"]["Error428"];
            429: components["responses"]["Error429"];
        };
    };
    listNotices: {
        parameters: {
            query?: {
                limit?: components["parameters"]["Limit"];
                cursor?: components["parameters"]["Cursor"];
                /** @description Filter inside server-authorized scope only; never overrides role/ownership. */
                status?: components["schemas"]["NoticeStatus"];
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Success */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: components["schemas"]["Notice"][];
                        page?: components["schemas"]["Pagination"];
                    };
                };
            };
            401: components["responses"]["Error401"];
            403: components["responses"]["Error403"];
            404: components["responses"]["Error404"];
            409: components["responses"]["Error409"];
            412: components["responses"]["Error412"];
            422: components["responses"]["Error422"];
            428: components["responses"]["Error428"];
            429: components["responses"]["Error429"];
        };
    };
    createNotice: {
        parameters: {
            query?: never;
            header: {
                "Idempotency-Key": components["parameters"]["IdempotencyKey"];
            };
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["NoticeInput"];
            };
        };
        responses: {
            /** @description Success */
            201: {
                headers: {
                    /** @description Current resource revision for If-Match commands; invoices/contracts/tickets encode their version. Profile/account may use a revision derived from updatedAt. */
                    ETag?: string;
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: components["schemas"]["Notice"];
                    };
                };
            };
            401: components["responses"]["Error401"];
            403: components["responses"]["Error403"];
            404: components["responses"]["Error404"];
            409: components["responses"]["Error409"];
            412: components["responses"]["Error412"];
            422: components["responses"]["Error422"];
            428: components["responses"]["Error428"];
            429: components["responses"]["Error429"];
        };
    };
    getNotice: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Success */
            200: {
                headers: {
                    /** @description Current resource revision for If-Match commands; invoices/contracts/tickets encode their version. Profile/account may use a revision derived from updatedAt. */
                    ETag?: string;
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: components["schemas"]["Notice"];
                    };
                };
            };
            401: components["responses"]["Error401"];
            403: components["responses"]["Error403"];
            404: components["responses"]["Error404"];
            409: components["responses"]["Error409"];
            412: components["responses"]["Error412"];
            422: components["responses"]["Error422"];
            428: components["responses"]["Error428"];
            429: components["responses"]["Error429"];
        };
    };
    deleteDraftNotice: {
        parameters: {
            query?: never;
            header: {
                "Idempotency-Key": components["parameters"]["IdempotencyKey"];
                /** @description ETag/version from the current representation; stale returns 412. */
                "If-Match": components["parameters"]["IfMatch"];
            };
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Success */
            200: {
                headers: {
                    /** @description Current resource revision for If-Match commands; invoices/contracts/tickets encode their version. Profile/account may use a revision derived from updatedAt. */
                    ETag?: string;
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: components["schemas"]["Job"];
                    };
                };
            };
            401: components["responses"]["Error401"];
            403: components["responses"]["Error403"];
            404: components["responses"]["Error404"];
            409: components["responses"]["Error409"];
            412: components["responses"]["Error412"];
            422: components["responses"]["Error422"];
            428: components["responses"]["Error428"];
            429: components["responses"]["Error429"];
        };
    };
    reviseNotice: {
        parameters: {
            query?: never;
            header: {
                "Idempotency-Key": components["parameters"]["IdempotencyKey"];
                /** @description ETag/version from the current representation; stale returns 412. */
                "If-Match": components["parameters"]["IfMatch"];
            };
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["NoticeInput"];
            };
        };
        responses: {
            /** @description Success */
            200: {
                headers: {
                    /** @description Current resource revision for If-Match commands; invoices/contracts/tickets encode their version. Profile/account may use a revision derived from updatedAt. */
                    ETag?: string;
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: components["schemas"]["Notice"];
                    };
                };
            };
            401: components["responses"]["Error401"];
            403: components["responses"]["Error403"];
            404: components["responses"]["Error404"];
            409: components["responses"]["Error409"];
            412: components["responses"]["Error412"];
            422: components["responses"]["Error422"];
            428: components["responses"]["Error428"];
            429: components["responses"]["Error429"];
        };
    };
    publishNotice: {
        parameters: {
            query?: never;
            header: {
                "Idempotency-Key": components["parameters"]["IdempotencyKey"];
                /** @description ETag/version from the current representation; stale returns 412. */
                "If-Match": components["parameters"]["IfMatch"];
            };
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["ReasonInput"];
            };
        };
        responses: {
            /** @description Success */
            200: {
                headers: {
                    /** @description Current resource revision for If-Match commands; invoices/contracts/tickets encode their version. Profile/account may use a revision derived from updatedAt. */
                    ETag?: string;
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: components["schemas"]["Notice"];
                    };
                };
            };
            401: components["responses"]["Error401"];
            403: components["responses"]["Error403"];
            404: components["responses"]["Error404"];
            409: components["responses"]["Error409"];
            412: components["responses"]["Error412"];
            422: components["responses"]["Error422"];
            428: components["responses"]["Error428"];
            429: components["responses"]["Error429"];
        };
    };
    withdrawNotice: {
        parameters: {
            query?: never;
            header: {
                "Idempotency-Key": components["parameters"]["IdempotencyKey"];
                /** @description ETag/version from the current representation; stale returns 412. */
                "If-Match": components["parameters"]["IfMatch"];
            };
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["ReasonInput"];
            };
        };
        responses: {
            /** @description Success */
            200: {
                headers: {
                    /** @description Current resource revision for If-Match commands; invoices/contracts/tickets encode their version. Profile/account may use a revision derived from updatedAt. */
                    ETag?: string;
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: components["schemas"]["Notice"];
                    };
                };
            };
            401: components["responses"]["Error401"];
            403: components["responses"]["Error403"];
            404: components["responses"]["Error404"];
            409: components["responses"]["Error409"];
            412: components["responses"]["Error412"];
            422: components["responses"]["Error422"];
            428: components["responses"]["Error428"];
            429: components["responses"]["Error429"];
        };
    };
    listOwnNotifications: {
        parameters: {
            query?: {
                limit?: components["parameters"]["Limit"];
                cursor?: components["parameters"]["Cursor"];
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Success */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: components["schemas"]["Notification"][];
                        page?: components["schemas"]["Pagination"];
                    };
                };
            };
            401: components["responses"]["Error401"];
            403: components["responses"]["Error403"];
            404: components["responses"]["Error404"];
            409: components["responses"]["Error409"];
            412: components["responses"]["Error412"];
            422: components["responses"]["Error422"];
            428: components["responses"]["Error428"];
            429: components["responses"]["Error429"];
        };
    };
    markOwnNotificationRead: {
        parameters: {
            query?: never;
            header: {
                "Idempotency-Key": components["parameters"]["IdempotencyKey"];
            };
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Success */
            200: {
                headers: {
                    /** @description Current resource revision for If-Match commands; invoices/contracts/tickets encode their version. Profile/account may use a revision derived from updatedAt. */
                    ETag?: string;
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: components["schemas"]["Notification"];
                    };
                };
            };
            401: components["responses"]["Error401"];
            403: components["responses"]["Error403"];
            404: components["responses"]["Error404"];
            409: components["responses"]["Error409"];
            412: components["responses"]["Error412"];
            422: components["responses"]["Error422"];
            428: components["responses"]["Error428"];
            429: components["responses"]["Error429"];
        };
    };
    requestUpload: {
        parameters: {
            query?: never;
            header: {
                "Idempotency-Key": components["parameters"]["IdempotencyKey"];
            };
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["UploadInput"];
            };
        };
        responses: {
            /** @description Success */
            201: {
                headers: {
                    /** @description Current resource revision for If-Match commands; invoices/contracts/tickets encode their version. Profile/account may use a revision derived from updatedAt. */
                    ETag?: string;
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: components["schemas"]["File"];
                    };
                };
            };
            401: components["responses"]["Error401"];
            403: components["responses"]["Error403"];
            404: components["responses"]["Error404"];
            409: components["responses"]["Error409"];
            412: components["responses"]["Error412"];
            422: components["responses"]["Error422"];
            428: components["responses"]["Error428"];
            429: components["responses"]["Error429"];
        };
    };
    completeUpload: {
        parameters: {
            query?: never;
            header: {
                "Idempotency-Key": components["parameters"]["IdempotencyKey"];
            };
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["UploadCompletionInput"];
            };
        };
        responses: {
            /** @description Success */
            200: {
                headers: {
                    /** @description Current resource revision for If-Match commands; invoices/contracts/tickets encode their version. Profile/account may use a revision derived from updatedAt. */
                    ETag?: string;
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: components["schemas"]["File"];
                    };
                };
            };
            401: components["responses"]["Error401"];
            403: components["responses"]["Error403"];
            404: components["responses"]["Error404"];
            409: components["responses"]["Error409"];
            412: components["responses"]["Error412"];
            422: components["responses"]["Error422"];
            428: components["responses"]["Error428"];
            429: components["responses"]["Error429"];
        };
    };
    authorizeFileDownload: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Success */
            200: {
                headers: {
                    /** @description Current resource revision for If-Match commands; invoices/contracts/tickets encode their version. Profile/account may use a revision derived from updatedAt. */
                    ETag?: string;
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: components["schemas"]["Download"];
                    };
                };
            };
            401: components["responses"]["Error401"];
            403: components["responses"]["Error403"];
            404: components["responses"]["Error404"];
            409: components["responses"]["Error409"];
            412: components["responses"]["Error412"];
            422: components["responses"]["Error422"];
            428: components["responses"]["Error428"];
            429: components["responses"]["Error429"];
        };
    };
    getOwnAccount: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Success */
            200: {
                headers: {
                    /** @description Current resource revision for If-Match commands; invoices/contracts/tickets encode their version. Profile/account may use a revision derived from updatedAt. */
                    ETag?: string;
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: components["schemas"]["Account"];
                    };
                };
            };
            401: components["responses"]["Error401"];
            403: components["responses"]["Error403"];
            404: components["responses"]["Error404"];
            409: components["responses"]["Error409"];
            412: components["responses"]["Error412"];
            422: components["responses"]["Error422"];
            428: components["responses"]["Error428"];
            429: components["responses"]["Error429"];
        };
    };
    updateOwnAccount: {
        parameters: {
            query?: never;
            header: {
                "Idempotency-Key": components["parameters"]["IdempotencyKey"];
                /** @description ETag/version from the current representation; stale returns 412. */
                "If-Match": components["parameters"]["IfMatch"];
            };
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["SelfAccountPatch"];
            };
        };
        responses: {
            /** @description Success */
            200: {
                headers: {
                    /** @description Current resource revision for If-Match commands; invoices/contracts/tickets encode their version. Profile/account may use a revision derived from updatedAt. */
                    ETag?: string;
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: components["schemas"]["Account"];
                    };
                };
            };
            401: components["responses"]["Error401"];
            403: components["responses"]["Error403"];
            404: components["responses"]["Error404"];
            409: components["responses"]["Error409"];
            412: components["responses"]["Error412"];
            422: components["responses"]["Error422"];
            428: components["responses"]["Error428"];
            429: components["responses"]["Error429"];
        };
    };
    changeOwnPassword: {
        parameters: {
            query?: never;
            header: {
                "Idempotency-Key": components["parameters"]["IdempotencyKey"];
            };
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["PasswordChangeInput"];
            };
        };
        responses: {
            /** @description Success */
            200: {
                headers: {
                    /** @description Current resource revision for If-Match commands; invoices/contracts/tickets encode their version. Profile/account may use a revision derived from updatedAt. */
                    ETag?: string;
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: components["schemas"]["Account"];
                    };
                };
            };
            401: components["responses"]["Error401"];
            403: components["responses"]["Error403"];
            404: components["responses"]["Error404"];
            409: components["responses"]["Error409"];
            412: components["responses"]["Error412"];
            422: components["responses"]["Error422"];
            428: components["responses"]["Error428"];
            429: components["responses"]["Error429"];
        };
    };
    requestOwnContactChange: {
        parameters: {
            query?: never;
            header: {
                "Idempotency-Key": components["parameters"]["IdempotencyKey"];
            };
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["ContactChallengeInput"];
            };
        };
        responses: {
            /** @description Success */
            202: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: components["schemas"]["ContactChallenge"];
                    };
                };
            };
            401: components["responses"]["Error401"];
            403: components["responses"]["Error403"];
            404: components["responses"]["Error404"];
            409: components["responses"]["Error409"];
            412: components["responses"]["Error412"];
            422: components["responses"]["Error422"];
            428: components["responses"]["Error428"];
            429: components["responses"]["Error429"];
        };
    };
    completeOwnContactChange: {
        parameters: {
            query?: never;
            header: {
                "Idempotency-Key": components["parameters"]["IdempotencyKey"];
            };
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["ContactVerificationInput"];
            };
        };
        responses: {
            /** @description Success */
            200: {
                headers: {
                    /** @description Current resource revision for If-Match commands; invoices/contracts/tickets encode their version. Profile/account may use a revision derived from updatedAt. */
                    ETag?: string;
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: components["schemas"]["Account"];
                    };
                };
            };
            401: components["responses"]["Error401"];
            403: components["responses"]["Error403"];
            404: components["responses"]["Error404"];
            409: components["responses"]["Error409"];
            412: components["responses"]["Error412"];
            422: components["responses"]["Error422"];
            428: components["responses"]["Error428"];
            429: components["responses"]["Error429"];
        };
    };
    getAccount: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Success */
            200: {
                headers: {
                    /** @description Current resource revision for If-Match commands; invoices/contracts/tickets encode their version. Profile/account may use a revision derived from updatedAt. */
                    ETag?: string;
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: components["schemas"]["Account"];
                    };
                };
            };
            401: components["responses"]["Error401"];
            403: components["responses"]["Error403"];
            404: components["responses"]["Error404"];
            409: components["responses"]["Error409"];
            412: components["responses"]["Error412"];
            422: components["responses"]["Error422"];
            428: components["responses"]["Error428"];
            429: components["responses"]["Error429"];
        };
    };
}
