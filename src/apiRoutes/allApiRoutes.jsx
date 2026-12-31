const ApiRoutes = {
    Auth: {
        login: '/api/auth/login',
    },
    Lead: {
        create: '/api/leads',
        getAllLeads: '/api/leads',
        getAll: '/api/leads',
        update: '/api/leads',
        delete: '/api/leads',
        getById: '/api/leads',
        allotmentHistory: '/api/leads',
        sourceWiseStats: '/api/leads/stats/source-wise',
        //schedule lead ......
        leadSchedule: '/api/leads/{id}/followups',
        // get lead follow-ups
        getFollowUps: '/api/leads/{id}/followups',
        // mark a lead .
        markLead: '/api/leads/followups/{followUpId}/complete',
        completeFollowUp: '/api/leads/followups/{followUpId}/complete',
        infoPanel: '/api/leads/{leadId}/info-panel',
        sendWhatsApp: '/api/leads/{leadId}/course-template/whatsapp',
        sendEmail: '/api/leads/{leadId}/course-template/email',
        reassign: '/api/leads/reassign',
        reassignDistribute: '/api/leads/reassign/distribute',
        changeStatus: '/api/leads/{id}/change-status',
        resetToRaw: '/api/leads/{id}/reset-to-raw',
        bulkResetToRaw: '/api/leads/bulk-reset-to-raw',
        manualApproveRegistration: '/api/leads/{id}/manual-approve-registration',
        retryCmsVerification: '/api/leads/{id}/retry-cms-verification',
        statusHistory: '/api/leads/{id}/status-history',
        avail: '/api/leads/{id}/avail',
        assignmentHistory:'/api/leads/{id}/assignment-history',
        actionEnforcement: '/api/leads/{id}/action-enforcement',
        updateRemarks: '/api/leads/{id}/remarks',
    },
    FollowUp: {
        getAllFollowUps: '/api/followups',
        getToday: '/api/followups/today',
        getPending: '/api/followups/pending',
        getCompleted: '/api/followups/completed',
        dashboardStats: '/api/followups/dashboard',
        reschedule: '/api/followups/{id}/reschedule',
        complete: '/api/followups/{id}/complete',
        cancel: '/api/followups/{id}/cancel',
        notConnected: '/api/followups/{id}/not-connected',
        updateStatus: '/api/followups/{id}/status',
        open: '/api/followups/{id}/open',
    },
    LeadAnalytics: {
        courseStatus: '/api/leads/analytics/course-status',
        userStatus: '/api/leads/analytics/user-status',
        courseUserStatus: '/api/leads/analytics/course-user-status',
    },
    Lead_Source: {
        create: '/api/lead-sources',
        getAll: '/api/lead-sources',
        getDetailsById: '/api/lead-sources/{id}',
        update: '/api/lead-sources/{id}',
        delete: '/api/lead-sources/{id}',
        toggle: '/api/lead-sources/{id}/toggle-active'
    },
    Users: {
        getAllUser: "/api/users",
        create: "/api/users",
        getById: "/api/users/{id}",
        update: "/api/users/{id}",
        delete: "/api/users/{id}",
        courseMatrix: "/api/users/{userId}/lead-matrix/course",
        programMatrix: "/api/users/{userId}/lead-matrix/program",
        creationOptions: "/api/users/creation-options",
        bulkUpload: "/api/users/bulk-upload",
        bulkUploadValidate: "/api/users/bulk-upload/validate",
        bulkUploadTemplate: "/api/users/bulk-upload/template",
        bulkUploadErrorFile: "/api/users/bulk-upload/{importId}/error-file"
    },
    Role: {
        getPermissions: '/api/roles',
        getAllRoles: "/api/roles",
        cretae: '/api/roles',
        upadte: '/api/roles/{id}',
        delete: '/api/roles/{id}',
        getDetailsById: "/api/roles/{id}",
        activate: "/api/roles/{id}/activate",
        deactivate: "/api/roles/{id}/deactivate",
    },
    Permission: {
        getAll: "/api/permissions",
        getUnmapped: "/api/permissions/unmapped",
        create: "/api/permissions",
        getDetailsById: "/api/permissions/{id}",
        update: "/api/permissions/{id}",
        delete: "/api/permissions/{id}",
    },

    Counselors: {
        // endpoint is role but work for conseller
        getAllCounselors: "/api/users/by-role",
        getUserPerformance: "/api/users/performance"
    },

    CoursesTypes: {
        create: "/api/course-types",
        getAllCourse: "/api/course-types",
        update: "/api/course-types/{id}",
        delete: "/api/course-types/{id}",
        toggle: "/api/course-types/{id}/toggle-active",
        getDetailsById: "/api/course-types/{id}",
        getActive: "/api/course-types/active"
    },

    Course: {
        createCourse: '/api/courses',
        getAllCourses: "/api/courses",
        update: '/api/courses/{id}',
        delete: '/api/courses/{id}',
        toggle: '/api/courses/{id}/toggle-active',
        details: '/api/courses/{id}',
        communicationConfig: '/api/courses/{courseId}/communication-config',
        uploadImage: '/api/courses/{courseId}/images',
        getImages: '/api/courses/{courseId}/images',
        bulkUpload: '/api/courses/bulk-upload',
        bulkUploadValidate: '/api/courses/bulk-upload/validate',
        bulkUploadTemplate: '/api/courses/bulk-upload/template',
        bulkUploadErrorFile: '/api/courses/bulk-upload/{importId}/error-file'
    },

    CourseImage: {
        update: '/api/course-images/{imageId}',
        delete: '/api/course-images/{imageId}'
    },

    LeadStatus: {
        create: '/api/lead-statuses',
        getAll: '/api/lead-statuses',
        update: '/api/lead-statuses/{id}',
        delete: '/api/lead-statuses/{id}',
        toggle: '/api/lead-statuses/{id}/toggle-active',
        getDetailsById: '/api/lead-statuses/{id}',
        getActive: '/api/lead-status/active'
    },

    Email: {
        send: '/api/emails/send',
        test: '/api/emails/test',
        logs: '/api/emails/logs',
        status: '/api/emails/config/status',
    },

    FollowUp: {
        getAllFollowUps: "/api/followups",
        getByUser: "/api/followups/user/{userId}",
        getToday: "/api/followups/today",
        getPending: "/api/followups/pending",
        getCompleted: "/api/followups/completed",
        reschedule: "/api/followups/{id}/reschedule",
        complete: "/api/followups/{id}/complete",
        cancel: "/api/followups/{id}/cancel",
        reassign: "/api/follow-ups/reassign",
        reassignDistribute: "/api/follow-ups/reassign/distribute",
        completeFollowup: "/api/followups/{id}/complete",
        cancelFollowup: "/api/followups/{id}/cancel",
        notConnected: "/api/followups/{id}/not-connected",
        updateStatus: "/api/followups/{id}/status",
    },

    Grads: {
        create: '/api/grades',
        getAll: '/api/grades',
        getById: '/api/grades/{id}',
        update: '/api/grades/{id}',
        delete: '/api/grades/{id}',
        toggle: '/api/grades/{id}/toggle-active'
    },

    Boards: {
        create: '/api/boards',
        getAll: '/api/boards',
        getById: '/api/boards/{id}',
        update: '/api/boards/{id}',
        delete: '/api/boards/{id}',
        toggle: '/api/boards/{id}/toggle-active'
    },

    Streams: {
        create: '/api/streams',
        getAll: '/api/streams',
        getById: '/api/streams/{id}',
        update: '/api/streams/{id}',
        delete: '/api/streams/{id}',
        toggle: '/api/streams/{id}/toggle-active',
        getActive: '/api/streams/active'
    },

    CourseTemplate: {
        create: '/api/course-templates',
        getAll: '/api/course-templates',
        update: '/api/course-templates/{id}',
        delete: '/api/course-templates/{id}',
        getByCourseId: '/api/courses/{courseId}/templates',
        getById: '/api/course-templates/{id}',
    },

    USP: {
        add: '/api/courses/{courseId}/usps',
        getAll: '/api/courses/{courseId}/usps',
        update: '/api/course-usps/{uspId}',
        delete: '/api/course-usps/{uspId}',
    },

    Dashboard: {
        leadStatus: '/api/dashboard/lead-status',
        leadSource: '/api/dashboard/lead-source',
        grade: '/api/dashboard/grade',
        course: '/api/dashboard/course',
        board: '/api/dashboard/board',
        stream: '/api/dashboard/stream',
        courseTypes: '/api/dashboard/course-types',
        recentActivity: '/api/dashboard/recent-activity',
        summary: '/api/dashboard/summary',
        lowDataUsers: '/api/dashboard/low-data-users',
        usersNotLoggedIn: '/api/dashboard/users-not-logged-in',
        followupUsersNotLoggedIn11am: '/api/dashboard/followup-users-not-logged-in-11am',
        //its all cards 
        unallottedCount: '/api/dashboard/leads/unallotted/count',
        availedCount: '/api/dashboard/leads/availed/count',
        allottedCount: '/api/dashboard/leads/allotted/count',
        multiSourceCount: '/api/dashboard/leads/multi-source/count',
        registrationRejectedCount: '/api/dashboard/leads/registration-rejected/count',
        unmappedCount: '/api/dashboard/leads/unmapped/count',
        todayFollowUpsCount: '/api/dashboard/followups/today/count',
        followupStatusCounts: '/api/dashboard/followups/status-counts',
    },

    Distribution: {
        preview: '/api/leads/distribute/preview',
        distribute: '/api/leads/distribute',
    },

    Department: {
        create: '/api/departments',
        getAll: '/api/departments',
        getDetailsById: '/api/departments/{id}',
        update: '/api/departments/{id}',
        delete: '/api/departments/{id}',
        toggle: '/api/departments/{id}/toggle-active',
        getUsers: '/api/departments/{id}/users',
        getHods: '/api/departments/{id}/hods',
        getCounsellors: '/api/departments/{id}/counsellors',
        bulkUpload: '/api/departments/bulk-upload',
        bulkUploadValidate: '/api/departments/bulk-upload/validate',
        bulkUploadTemplate: '/api/departments/bulk-upload/template',
        bulkUploadErrorFile: '/api/departments/bulk-upload/{importId}/error-file'
    },

    Dropdowns: {
        boards: '/api/dropdowns/boards',
        streams: '/api/dropdowns/streams',
        courseTypes: '/api/dropdowns/course-types',
        programs: '/api/dropdowns/programs',
        courses: '/api/dropdowns/courses',
        departments: '/api/dropdowns/departments',
        grades: '/api/dropdowns/grades',
        leadSources: '/api/dropdowns/lead-sources',
        leadStatuses: '/api/dropdowns/lead-statuses',
        roles: '/api/dropdowns/roles',
        users: '/api/dropdowns/users',
        followupStatuses: '/api/dropdowns/followup-statuses',
        followupLeadStatuses: '/api/dropdowns/followup-lead-statuses',
        states: '/api/dropdowns/states',
        cities: '/api/dropdowns/cities'
    },

    Program: {
        create: '/api/programs',
        getAll: '/api/programs',
        getActive: '/api/programs/active',
        getById: '/api/programs/{id}',
        update: '/api/programs/{id}',
        delete: '/api/programs/{id}',
        toggle: '/api/programs/{id}/toggle-active',
        mapCourses: '/api/programs/{id}/courses',
        getCourses: '/api/programs/{id}/courses',
    },

    DataSegregation: {
        capabilities: '/api/data-segregation/capabilities',
        courseTypes: '/api/data-segregation/course-types',
        matrix: '/api/data-segregation/matrix',
        userAnalytics: '/api/data-segregation/user-analytics',
        leadStatusAnalytics: '/api/data-segregation/lead-status-analytics',
        courseWise: '/api/data-segregation/course-wise',
        courseUsers: '/api/data-segregation/courses/{courseId}/users',
        userAllocationSummary: '/api/data-segregation/user-allocation-summary',
        userAllocationUsers: '/api/data-segregation/user-allocation-users'
    },

    LeadAnalytics: {
        courseStatus: '/api/leads/analytics/course-status',
        userStatus: '/api/leads/analytics/user-status',
        courseUserStatus: '/api/leads/analytics/course-user-status'
    },

    InfoPanel: {
        getByCourse: '/api/info-panels/course/{courseId}',
        getByLead: '/api/info-panels/lead/{leadId}',
        getById: '/api/info-panels/{id}',
        permissions: '/api/info-panels/permissions',
        create: '/api/info-panels',
        update: '/api/info-panels/{id}',
        delete: '/api/info-panels/{id}',
        addCompetitor: '/api/info-panels/{id}/competitors',
        updateCompetitor: '/api/info-panels/{id}/competitors/{competitorId}',
        deleteCompetitor: '/api/info-panels/{id}/competitors/{competitorId}',
        reorderCompetitors: '/api/info-panels/{id}/competitors/reorder',
        bulkUpload: '/api/course-info-panel/bulk-upload',
        validateBulkUpload: '/api/course-info-panel/bulk-upload/validate',
        downloadTemplate: '/api/course-info-panel/bulk-upload/template',
        downloadErrorFile: '/api/course-info-panel/bulk-upload/{importId}/error-file',
    },

    Reports: {
        getUserPerformance: '/api/reports/user-performance',
        exportUserPerformance: '/api/reports/user-performance/export',
        getSessions: '/api/reports/sessions',
        getActiveSession: '/api/reports/active-session',
    },

    Settings: {
        crmConfig: '/api/settings/crm-config',
    },

    AllocationRules: {
        list: '/api/allocation-rules',
        byId: '/api/allocation-rules/{id}',
        create: '/api/allocation-rules',
        update: '/api/allocation-rules/{id}',
        toggle: '/api/allocation-rules/{id}/toggle',
        delete: '/api/allocation-rules/{id}',
        filterOptions: '/api/allocation-rules/filter-options',
        logs: '/api/allocation-rules/logs',
        exportLogs: '/api/allocation-rules/logs/export',
        configuration: '/api/allocation-rules/configuration',
    },

    CourseWhatsApp: {
        messageTypes: '/api/whatsapp/message-types',
        runtimeConfig: '/api/whatsapp/runtime-config',
        list: '/api/whatsapp/course-messages',
        resolveTemplate: '/api/whatsapp/course-messages/resolve',
        byId: '/api/whatsapp/course-messages/{id}',
        create: '/api/whatsapp/course-messages',
        update: '/api/whatsapp/course-messages/{id}',
        toggleEnabled: '/api/whatsapp/course-messages/{id}/toggle-enabled',
        delete: '/api/whatsapp/course-messages/{id}',
        preview: '/api/whatsapp/course-messages/preview',
        bulkImport: '/api/whatsapp/course-messages/bulk-import',
        bulkImportTemplate: '/api/whatsapp/course-messages/bulk-import/template',
        bulkImportErrorFile: '/api/whatsapp/course-messages/bulk-import/{importId}/error-file',
        prepareStudentMessages: '/api/whatsapp/leads/{leadId}/prepare',
        recordAttempt: '/api/whatsapp/leads/{leadId}/attempts',
        leadHistory: '/api/whatsapp/leads/{leadId}/history',
        coursePoster: '/api/whatsapp/courses/{courseId}/poster',
        coursePosterFile: '/api/whatsapp/courses/{courseId}/poster/file',
        coursePosters: '/api/whatsapp/courses/{courseId}/posters',
        coursePosterById: '/api/whatsapp/courses/{courseId}/posters/{posterId}',
        coursePosterByIdFile: '/api/whatsapp/courses/{courseId}/posters/{posterId}/file',
        coursePosterToggleActive: '/api/whatsapp/courses/{courseId}/posters/{posterId}/toggle-active',
        coursePosterReplaceFile: '/api/whatsapp/courses/{courseId}/posters/{posterId}/file',
    },

    DataCenter: {
        myAccess: '/api/data-center/my-access',
        sources: '/api/data-center/sources',
        dashboard: '/api/data-center/dashboard',
        collected: '/api/data-center/collected',
        collectedById: '/api/data-center/collected/{id}',
        bulkTemplate: '/api/data-center/bulk-upload/template',
        bulkPreview: '/api/data-center/bulk-upload/preview',
        bulkUpload: '/api/data-center/bulk-upload',
        importBatches: '/api/data-center/import-batches',
        importBatchErrors: '/api/data-center/import-batches/{batchId}/errors',
        validation: '/api/data-center/validation',
        validationById: '/api/data-center/validation/{id}',
        validationDecision: '/api/data-center/validation/{id}/decision',
        community: '/api/data-center/community',
        communityById: '/api/data-center/community/{id}',
        communityComplete: '/api/data-center/community/{id}/complete',
        records: '/api/data-center/records',
        recordById: '/api/data-center/records/{id}',
        assignRecord: '/api/data-center/records/{id}/assign',
        stageHistory: '/api/data-center/records/{id}/stage-history',
        auditHistory: '/api/data-center/records/{id}/audit-history',
        exportCsv: '/api/data-center/export',
        transferToLeads: '/api/data-center/records/{id}/transfer-to-leads',
        recordTransferHistory: '/api/data-center/records/{id}/transfer-history',
        transferHistory: '/api/data-center/transfer-history',
        stageFieldConfigs: '/api/data-center/configuration/stage-fields',
        userPermissionSummary: '/api/data-center/configuration/user-permissions/summary',
        userPermissionOverrides: '/api/data-center/configuration/user-permissions/{userId}',
        saveUserPermissionOverrides: '/api/data-center/configuration/user-permissions',
        bulkUserPermissionOverrides: '/api/data-center/configuration/user-permissions/bulk',
        distributionConfig: '/api/data-center/configuration/distribution/{stage}',
        stageUsers: '/api/data-center/configuration/stage-users/{stage}',
        distributionLogs: '/api/data-center/distribution-logs',
    }
}

export default ApiRoutes;

