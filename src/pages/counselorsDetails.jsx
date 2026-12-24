import React, { useState, useEffect, useCallback, useRef } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { FiEye, FiMessageSquare, FiUserPlus, FiFilter, FiCheckSquare } from 'react-icons/fi';
import { useAppContext } from '../AppContext';
import { usePermissions } from '../PermissionContext';
import { getCounselorById } from '../Services/Counselors/counselors';
import {
    getLeadStatusBreakdown,
    getLeadSourceBreakdown,
    getGradeBreakdown,
    getBoardBreakdown,
    getCourseTypesBreakdown,
} from '../Services/cards/cardService';
import {
    getBoardsDropdown,
    getCourseTypesDropdown,
    getCoursesDropdown,
    getDepartmentsDropdown,
    getGradesDropdown,
    getLeadSourcesDropdown,
    getLeadStatusesDropdown,
    getUsersDropdown,
} from '../Services/drop-down/dropDownService';
import { DEFAULT_LEAD_FILTERS } from '../Services/lead/leadFilterModel';
import axiosInstance from '../axiosInstance/axios';
import ApiRoutes from '../apiRoutes/allApiRoutes';
import LeadCards from '../component/reusable/DashBoards/leadCards';
import LeadSource from '../component/reusable/DashBoards/leadSource';
import CategorywiseCard from '../component/reusable/DashBoards/categorywiseCard';
import BoardWiseCard from '../component/reusable/DashBoards/BoardWiseCard';
import GradWiseCard from '../component/reusable/DashBoards/gradWiseCard';
// import UnallottedCard from '../component/reusable/DashBoards/UnallottedCard';
import AvailedCard from '../component/reusable/DashBoards/availedCard';
import AllottedCard from '../component/reusable/DashBoards/allottedCard';
import ReusableTable from '../component/reusable/table';
import LeadRemarkModal from '../component/reusable/Leads/LeadRemarkModal';
import AssignLeadModal from '../component/reusable/Leads/AssignLeadModal';
import ReassignModal from '../component/reusable/Leads/ReassignModal';
import LeadFilterDrawer from '../component/reusable/Leads/LeadFilterDrawer';
import CourseUserStatusAnalyticsSection from '../component/reusable/analytics/CourseUserStatusAnalyticsSection';
import * as XLSX from 'xlsx';
import { getCourseLeadMatrix, getProgramLeadMatrix } from '../Services/user/userLeadMatrixService';

// ─── Lead table columns ───────────────────────────────────────────────────────
const buildLeadColumns = (page, size, selectedRows, onToggleRow, onToggleAll, currentData, hasPermission) => [
    {
        key: 'checkbox',
        header: hasPermission('LEAD_ASSIGN') ? (
            <input
                type="checkbox"
                checked={currentData.length > 0 && currentData.every(r => selectedRows.has(r.id ?? r.leadId))}
                onChange={(e) => onToggleAll(e.target.checked, currentData)}
                style={{ width: '15px', height: '15px', cursor: 'pointer', accentColor: '#4f46e5' }}
                title="Select All"
            />
        ) : null,
        sortable: false,
        render: (value, row) => {
            if (!hasPermission('LEAD_ASSIGN')) return null;
            const rowId = row.id ?? row.leadId;
            return (
                <input
                    type="checkbox"
                    checked={selectedRows.has(rowId)}
                    onChange={() => onToggleRow(rowId)}
                    onClick={(e) => e.stopPropagation()}
                    style={{ width: '15px', height: '15px', cursor: 'pointer', accentColor: '#4f46e5' }}
                />
            );
        },
    },
    {
        key: 'sno',
        header: 'S.No',
        sortable: false,
        render: (value, row, index) => (
            <span className="font-semibold text-gray-700">{page * size + index + 1}</span>
        ),
    },
    {
        key: 'leadCode',
        header: 'Lead Code',
        render: (value, row) => {
            const v = value || row.leadCode;
            const display = typeof v === 'object' ? (v?.code || v?.name || 'N/A') : (v || 'N/A');
            return <span className="font-semibold text-blue-600">{display}</span>;
        },
    },
    {
        key: 'lead',
        header: 'Lead Info',
        render: (value, row) => (
            <div className="font-semibold text-gray-800">
                {typeof row.fullName === 'object'
                    ? row.fullName?.name || row.fullName?.firstName || 'N/A'
                    : row.fullName || 'N/A'}
            </div>
        ),
    },
    {
        key: 'interestedCourses',
        header: 'Course',
        render: (value, row) => {
            // Priority: interestedCourses[0] > registered course
            if (Array.isArray(row.interestedCourses) && row.interestedCourses.length > 0) {
                const c = row.interestedCourses[0];
                return (typeof c === 'object' && c !== null) ? (c.courseName || c.name || 'N/A') : (c || 'N/A');
            }
            if (row.course && typeof row.course === 'object') return row.course.courseName || row.course.name || 'N/A';
            return 'N/A';
        },
    },
    {
        key: 'source',
        header: 'Source',
        render: (value, row) => {
            // Check if leadSources array exists and has items
            if (Array.isArray(row.leadSources) && row.leadSources.length > 0) {
                const sourcesToShow = row.leadSources.slice(0, 2);
                const remainingCount = row.leadSources.length - 2;

                return (
                    <div className="flex items-center gap-1">
                        {sourcesToShow.map((source, index) => {
                            // Generate a consistent color based on source name or code
                            const colors = [
                                'bg-blue-100 text-blue-800 border-blue-200',
                                'bg-green-100 text-green-800 border-green-200',
                                'bg-purple-100 text-purple-800 border-purple-200',
                                'bg-orange-100 text-orange-800 border-orange-200',
                                'bg-pink-100 text-pink-800 border-pink-200',
                                'bg-teal-100 text-teal-800 border-teal-200',
                                'bg-indigo-100 text-indigo-800 border-indigo-200',
                                'bg-red-100 text-red-800 border-red-200',
                            ];
                            const colorIndex = index % colors.length;
                            const sourceName = source?.name || source?.code || 'N/A';

                            return (
                                <span
                                    key={source?.id || index}
                                    className={`text-[10px] font-medium px-1.5 py-0.5 rounded border ${colors[colorIndex]}`}
                                >
                                    {sourceName}
                                </span>
                            );
                        })}
                        {remainingCount > 0 && (
                            <span className="text-[10px] font-medium px-1.5 py-0.5 rounded bg-gray-100 text-gray-600 border border-gray-200">
                                +{remainingCount}
                            </span>
                        )}
                    </div>
                );
            }
            // Fallback to sourceDetails if leadSources is empty
            if (row.sourceDetails) {
                return (
                    <span className="text-[10px] font-medium px-1.5 py-0.5 rounded bg-gray-100 text-gray-800 border border-gray-200">
                        {row.sourceDetails}
                    </span>
                );
            }
            return 'N/A';
        },
    },
    {
        key: 'currentStatus',
        header: 'Status',
        render: (value, row) => {
            const v = value || row.currentStatus;
            const display = typeof v === 'object' ? (v?.name || v?.code || 'N/A') : (v || 'N/A');
            return (
                <span className="badge bg-slate-200 text-slate-800 px-2 py-1 rounded text-xs font-medium">
                    {display}
                </span>
            );
        },
    },
    {
        key: 'assignedTo',
        header: 'Counselor',
        render: (value, row) => {
            if (typeof row.assignedTo === 'object' && row.assignedTo !== null)
                return `${row.assignedTo.firstName || ''} ${row.assignedTo.lastName || ''}`.trim() || 'Not Allotted';
            return row.assignedTo || 'Not Allotted';
        },
    },
    {
        key: 'nextFollowUpDate',
        header: 'Follow-up',
        render: (value, row) => {
            if (row.nextFollowUpDate) {
                try { return new Date(row.nextFollowUpDate).toLocaleDateString(); }
                catch { return 'Invalid Date'; }
            }
            return 'None';
        },
    },
    {
        key: 'createdBy',
        header: 'Created By',
        render: (value, row) => {
            const v = value || row.createdBy;
            if (typeof v === 'object' && v !== null)
                return `${v.firstName || ''} ${v.lastName || ''}`.trim() || 'N/A';
            return v || 'N/A';
        },
    },
];

// ─── Follow-up table columns ───────────────────────────────────────────────────
const buildFollowUpColumns = (page, size, isReassignableMode = false, selectedRows = new Set(), onToggleRow = () => { }, onToggleAll = () => { }, currentData = []) => {
    if (isReassignableMode) {
        // Columns for reassignable follow-ups API response
        return [
            {
                key: 'checkbox',
                header: (
                    <input
                        type="checkbox"
                        checked={currentData.length > 0 && currentData.every(r => selectedRows.has(r.id ?? r.followUpId))}
                        onChange={(e) => onToggleAll(e.target.checked, currentData)}
                        style={{ width: '15px', height: '15px', cursor: 'pointer', accentColor: '#4f46e5' }}
                        title="Select All"
                    />
                ),
                sortable: false,
                render: (value, row) => {
                    const rowId = row.id ?? row.followUpId;
                    return (
                        <input
                            type="checkbox"
                            checked={selectedRows.has(rowId)}
                            onChange={() => onToggleRow(rowId)}
                            onClick={(e) => e.stopPropagation()}
                            style={{ width: '15px', height: '15px', cursor: 'pointer', accentColor: '#4f46e5' }}
                        />
                    );
                },
            },
            {
                key: 'sno',
                header: 'S.No',
                sortable: false,
                render: (value, row, index) => (
                    <span className="font-semibold text-gray-700">{page * size + index + 1}</span>
                ),
            },
            {
                key: 'leadId',
                header: 'Lead ID',
                render: (value, row) => {
                    const v = row.leadId;
                    return <span className="font-semibold text-blue-600">{v || 'N/A'}</span>;
                },
            },
            {
                key: 'studentName',
                header: 'Student Name',
                render: (value, row) => (
                    <div className="font-semibold text-gray-800">
                        {row.studentName || 'N/A'}
                    </div>
                ),
            },
            {
                key: 'studentPhone',
                header: 'Phone',
                render: (value, row) => (
                    <div className="text-sm text-gray-600">
                        {row.studentPhone || 'N/A'}
                    </div>
                ),
            },
            {
                key: 'studentEmail',
                header: 'Email',
                render: (value, row) => (
                    <div className="text-sm text-gray-600">
                        {row.studentEmail || 'N/A'}
                    </div>
                ),
            },
            {
                key: 'followUpDate',
                header: 'Follow-up Date',
                render: (value, row) => {
                    if (row.followUpDate) {
                        try { return new Date(row.followUpDate).toLocaleDateString(); }
                        catch { return 'Invalid Date'; }
                    }
                    return 'N/A';
                },
            },
            {
                key: 'status',
                header: 'Status',
                render: (value, row) => {
                    const status = row.status || 'N/A';
                    const statusColors = {
                        'PENDING': 'bg-yellow-100 text-yellow-800',
                        'COMPLETED': 'bg-green-100 text-green-800',
                        'CANCELLED': 'bg-red-100 text-red-800',
                    };
                    const colorClass = statusColors[status] || 'bg-gray-100 text-gray-800';
                    return (
                        <span className={`badge ${colorClass} px-2 py-1 rounded text-xs font-medium`}>
                            {status}
                        </span>
                    );
                },
            },
            {
                key: 'currentResponsibleUserName',
                header: 'Current Responsible',
                render: (value, row) => (
                    <div className="text-sm text-gray-600">
                        {row.currentResponsibleUserName || 'N/A'}
                    </div>
                ),
            },
            {
                key: 'originalCreatorUserName',
                header: 'Original Creator',
                render: (value, row) => (
                    <div className="text-sm text-gray-600">
                        {row.originalCreatorUserName || 'N/A'}
                    </div>
                ),
            },
        ];
    }

    // Regular follow-up columns
    return [
        {
            key: 'sno',
            header: 'S.No',
            sortable: false,
            render: (value, row, index) => (
                <span className="font-semibold text-gray-700">{page * size + index + 1}</span>
            ),
        },
        {
            key: 'leadCode',
            header: 'Lead Code',
            render: (value, row) => {
                const v = row.leadCode;
                return <span className="font-semibold text-blue-600">{v || 'N/A'}</span>;
            },
        },
        {
            key: 'leadFullName',
            header: 'Lead Name',
            render: (value, row) => (
                <div className="font-semibold text-gray-800">
                    {row.leadFullName || 'N/A'}
                </div>
            ),
        },
        {
            key: 'followUpDate',
            header: 'Follow-up Date',
            render: (value, row) => {
                if (row.followUpDate) {
                    try { return new Date(row.followUpDate).toLocaleDateString(); }
                    catch { return 'Invalid Date'; }
                }
                return 'N/A';
            },
        },
        {
            key: 'remarks',
            header: 'Remarks',
            render: (value, row) => (
                <div className="text-sm text-gray-600">
                    {row.latestStatusRemark || row.remarks || 'N/A'}
                </div>
            ),
        },
        {
            key: 'status',
            header: 'Status',
            render: (value, row) => {
                const status = row.status || 'N/A';
                const statusColors = {
                    'PENDING': 'bg-yellow-100 text-yellow-800',
                    'COMPLETED': 'bg-green-100 text-green-800',
                    'CANCELLED': 'bg-red-100 text-red-800',
                };
                const colorClass = statusColors[status] || 'bg-gray-100 text-gray-800';
                return (
                    <span className={`badge ${colorClass} px-2 py-1 rounded text-xs font-medium`}>
                        {status}
                    </span>
                );
            },
        },
        {
            key: 'completed',
            header: 'Completed',
            render: (value, row) => (
                <span className="text-sm">
                    {row.completed ? (
                        <span className="text-green-600 font-medium">Yes</span>
                    ) : (
                        <span className="text-red-600 font-medium">No</span>
                    )}
                </span>
            ),
        },
        {
            key: 'completedAt',
            header: 'Completed At',
            render: (value, row) => {
                if (row.completedAt) {
                    try { return new Date(row.completedAt).toLocaleDateString(); }
                    catch { return 'Invalid Date'; }
                }
                return 'N/A';
            },
        },
    ];
};

// ─── Helper: fetch leads for selected card (server-side) ─────────────────────
const fetchLeadsForCard = async (activeFilters, counselorId, page, size, sortBy, sortDirection, filterRequest) => {
    if (!counselorId) return { content: [], totalElements: 0, totalPages: 0 };

    const params = {
        assignedUserIds: counselorId,  // always filter by this counselor
        page,
        size,
        sortBy: sortBy || 'createdAt',
        sortDirection: sortDirection || 'desc',
    };

    // Smart conversion function: array to singular/plural based on length
    const convertFilterRequest = (request) => {
        const converted = { ...request };

        // Convert leadStatusIds → statusId or statusIds
        if (converted.leadStatusIds?.length === 1) {
            converted.statusId = converted.leadStatusIds[0];
            delete converted.leadStatusIds;
        }

        // Convert boardIds → boardId or boardIds
        if (converted.boardIds?.length === 1) {
            converted.boardId = converted.boardIds[0];
            delete converted.boardIds;
        }

        // Convert gradeIds → gradeId or gradeIds
        if (converted.gradeIds?.length === 1) {
            converted.gradeId = converted.gradeIds[0];
            delete converted.gradeIds;
        }

        // Convert courseTypeIds → courseTypeId or courseTypeIds
        if (converted.courseTypeIds?.length === 1) {
            converted.courseTypeId = converted.courseTypeIds[0];
            delete converted.courseTypeIds;
        }

        // Convert courseIds → courseId or courseIds
        if (converted.courseIds?.length === 1) {
            converted.courseId = converted.courseIds[0];
            delete converted.courseIds;
        }

        // Convert departmentIds → departmentId or departmentIds
        if (converted.departmentIds?.length === 1) {
            converted.departmentId = converted.departmentIds[0];
            delete converted.departmentIds;
        }

        // Convert assignedUserIds → assignedUserId or assignedUserIds
        if (converted.assignedUserIds?.length === 1) {
            converted.assignedUserId = converted.assignedUserIds[0];
            delete converted.assignedUserIds;
        }

        // Convert leadSourceIds → leadSourceId or leadSourceIds
        if (converted.leadSourceIds?.length === 1) {
            converted.leadSourceId = converted.leadSourceIds[0];
            delete converted.leadSourceIds;
        }

        return converted;
    };

    // Use filterRequest with smart conversion instead of direct assignment
    Object.assign(params, convertFilterRequest(filterRequest));

    try {
        const res = await axiosInstance.get(ApiRoutes.Lead.getAllLeads, { params });
        const d = res?.data?.data || res?.data || {};
        return {
            content: d.content ?? (Array.isArray(d) ? d : []),
            totalElements: d.totalElements ?? 0,
            totalPages: d.totalPages ?? 0,
        };
    } catch (err) {
        console.error('Failed to fetch lead table data', err);
        return { content: [], totalElements: 0, totalPages: 0 };
    }
};

// ─── Helper: fetch follow-ups for user (server-side) ─────────────────────
const fetchFollowUpsForUser = async (userId, page, size) => {
    if (!userId) return { content: [], totalElements: 0, totalPages: 0 };

    const params = {
        page,
        size,
        sortBy: 'followUpDate',
        sortDirection: 'desc',
    };

    try {
        const url = ApiRoutes.FollowUp.getByUser.replace('{userId}', userId);
        const res = await axiosInstance.get(url, { params });
        const d = res?.data?.data || res?.data || {};
        return {
            content: d.content ?? (Array.isArray(d) ? d : []),
            totalElements: d.totalElements ?? 0,
            totalPages: d.totalPages ?? 0,
        };
    } catch (err) {
        console.error('Failed to fetch follow-up data', err);
        return { content: [], totalElements: 0, totalPages: 0 };
    }
};

// ─── Helper: fetch reassignable leads ─────────────────────────────────────
const fetchReassignableLeads = async (assignedUserId, page = 0, size = 10) => {
    try {
        const res = await axiosInstance.get('/api/leads/reassignable', {
            params: { assignedUserId, page, size }
        });
        const d = res?.data?.data || res?.data || {};
        console.log(d, "this is data of D")
        return {
            content: d.content ?? (Array.isArray(d) ? d : []),
            totalElements: d.totalElements ?? 0,
            totalPages: d.totalPages ?? 0,
        };
    } catch (err) {
        console.error('Failed to fetch reassignable leads', err);
        return { content: [], totalElements: 0, totalPages: 0 };
    }
};

// ─── Helper: fetch reassignable follow-ups ─────────────────────────────────
const fetchReassignableFollowUps = async (responsibleUserId, page = 0, size = 10) => {
    try {
        const res = await axiosInstance.get('/api/follow-ups/reassignable', {
            params: { responsibleUserId, page, size }
        });
        const d = res?.data?.data || res?.data || {};
        return {
            content: d.content ?? (Array.isArray(d) ? d : []),
            totalElements: d.totalElements ?? 0,
            totalPages: d.totalPages ?? 0,
        };
    } catch (err) {
        console.error('Failed to fetch reassignable follow-ups', err);
        return { content: [], totalElements: 0, totalPages: 0 };
    }
};

// ─── Reusable Lead Matrix Table Section ────────────────────────────────────────
const LeadMatrixSection = ({
    title,
    subtitle,
    itemLabel, // "Course" or "Program"
    matrix,
    loading,
    accentColor = "indigo",
    onExport,
}) => {
    const [search, setSearch] = useState('');

    const statuses = matrix?.statuses || [];
    const rows = (matrix?.rows || []).filter((r) => {
        if (!search.trim()) return true;
        const name = itemLabel === 'Course' ? r.courseName : r.programName;
        return name?.toLowerCase().includes(search.toLowerCase().trim());
    });

    const totalAllotted = rows.reduce((acc, r) => acc + (r.totalAllotted || 0), 0);
    const totalAvailed = rows.reduce((acc, r) => acc + (r.totalAvailed || 0), 0);

    const getStatusSentimentStyle = (sentiment) => {
        switch (sentiment) {
            case 'POSITIVE':
                return 'bg-emerald-50 text-emerald-700 border-emerald-200';
            case 'NEGATIVE':
                return 'bg-rose-50 text-rose-700 border-rose-200';
            case 'NEUTRAL':
            default:
                return 'bg-slate-50 text-slate-700 border-slate-200';
        }
    };

    return (
        <div className="mt-6 bg-white rounded-xl border border-gray-200 shadow-xs overflow-hidden">
            {/* Header */}
            <div className="p-4 border-b border-gray-100 flex flex-wrap items-center justify-between gap-3 bg-gray-50/50">
                <div className="flex items-center gap-2.5">
                    <div className={`w-1.5 h-6 rounded-full ${accentColor === 'purple' ? 'bg-purple-600' : 'bg-indigo-600'}`} />
                    <div>
                        <div className="flex items-center gap-2">
                            <h3 className="text-base font-bold text-gray-900">{title}</h3>
                            <span className="text-xs font-medium text-gray-500 bg-gray-200/70 px-2 py-0.5 rounded-full">
                                {matrix?.rows?.length || 0} {itemLabel}s
                            </span>
                        </div>
                        <p className="text-xs text-gray-500 mt-0.5">{subtitle}</p>
                    </div>
                </div>

                <div className="flex items-center gap-2">
                    {/* Search input */}
                    <div className="relative">
                        <input
                            type="text"
                            placeholder={`Search ${itemLabel}...`}
                            value={search}
                            onChange={(e) => setSearch(e.target.value)}
                            className="text-xs border border-gray-300 rounded-lg pl-8 pr-3 py-1.5 focus:outline-none focus:ring-1 focus:ring-indigo-500 w-44"
                        />
                        <svg className="w-3.5 h-3.5 text-gray-400 absolute left-2.5 top-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                        </svg>
                    </div>

                    {/* Export to Excel */}
                    {rows.length > 0 && onExport && (
                        <button
                            onClick={onExport}
                            className="flex items-center gap-1.5 text-xs font-semibold px-3 py-1.5 rounded-lg border border-gray-300 bg-white text-gray-700 hover:bg-gray-50 hover:text-gray-900 transition-all shadow-xs cursor-pointer"
                            title={`Export ${title} to Excel`}
                        >
                            <svg className="w-3.5 h-3.5 text-emerald-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 10v6m0 0l-3-3m3 3l3-3m2 8H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                            </svg>
                            Export Excel
                        </button>
                    )}
                </div>
            </div>

            {/* Content / Table */}
            {loading ? (
                <div className="flex justify-center items-center h-44">
                    <div className={`animate-spin rounded-full h-7 w-7 border-b-2 ${accentColor === 'purple' ? 'border-purple-600' : 'border-indigo-600'}`} />
                    <span className="ml-2.5 text-sm font-medium text-gray-500">Loading {title}...</span>
                </div>
            ) : rows.length === 0 ? (
                <div className="p-8 text-center text-gray-400">
                    <svg className="w-9 h-9 mx-auto text-gray-300 mb-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.5" d="M9 17v-2m3 2v-4m3 4v-6m2 10H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                    </svg>
                    <p className="text-sm font-medium text-gray-500">No active leads or {itemLabel.toLowerCase()} records found</p>
                </div>
            ) : (
                <div className="overflow-x-auto max-h-[500px]">
                    <table className="w-full text-left border-collapse text-xs">
                        <thead className="sticky top-0 z-10 bg-gray-100/95 backdrop-blur-xs border-b border-gray-200">
                            <tr>
                                <th className="p-3 font-semibold text-gray-700 min-w-[200px] sticky left-0 z-20 bg-gray-100">
                                    {itemLabel} Name
                                </th>
                                {statuses.map((st) => (
                                    <th
                                        key={st.statusId}
                                        className="p-2.5 text-center font-semibold min-w-[110px] whitespace-nowrap"
                                    >
                                        <div className="flex flex-col items-center gap-1">
                                            <span
                                                className={`px-2 py-0.5 rounded-md border text-[11px] font-semibold tracking-wide ${getStatusSentimentStyle(
                                                    st.sentimentCategory
                                                )}`}
                                                title={`Code: ${st.code}`}
                                            >
                                                {st.name}
                                            </span>
                                            {st.followUpStatus && (
                                                <span className="text-[10px] text-blue-600 font-medium">
                                                    ● Follow-up
                                                </span>
                                            )}
                                        </div>
                                    </th>
                                ))}
                                <th className="p-3 text-center font-bold text-indigo-700 min-w-[110px] bg-indigo-50/50 border-l border-indigo-100">
                                    Total Allotted
                                </th>
                                <th className="p-3 text-center font-bold text-emerald-700 min-w-[110px] bg-emerald-50/50 border-l border-emerald-100">
                                    Total Availed
                                </th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-gray-100">
                            {rows.map((row, idx) => {
                                const name = itemLabel === 'Course' ? row.courseName : row.programName;
                                const rowId = itemLabel === 'Course' ? row.courseId : row.programId;
                                return (
                                    <tr
                                        key={rowId || idx}
                                        className="hover:bg-indigo-50/20 transition-colors"
                                    >
                                        <td className="p-3 font-medium text-gray-800 sticky left-0 z-10 bg-white hover:bg-indigo-50/20 shadow-xs">
                                            <span className="line-clamp-1" title={name}>
                                                {name || 'Unknown'}
                                            </span>
                                        </td>
                                        {statuses.map((st) => {
                                            const count = row.statusCounts?.[st.statusId] ?? 0;
                                            return (
                                                <td
                                                    key={st.statusId}
                                                    className="p-2.5 text-center font-medium"
                                                >
                                                    {count > 0 ? (
                                                        <span className="inline-flex items-center justify-center px-2 py-0.5 rounded font-semibold text-gray-800 bg-gray-100 text-xs min-w-[24px]">
                                                            {count}
                                                        </span>
                                                    ) : (
                                                        <span className="text-gray-300 font-normal">0</span>
                                                    )}
                                                </td>
                                            );
                                        })}
                                        <td className="p-3 text-center font-bold text-indigo-700 bg-indigo-50/20 border-l border-indigo-100">
                                            {row.totalAllotted}
                                        </td>
                                        <td className="p-3 text-center font-bold text-emerald-700 bg-emerald-50/20 border-l border-emerald-100">
                                            {row.totalAvailed}
                                        </td>
                                    </tr>
                                );
                            })}
                        </tbody>
                        {/* Summary / Grand Total Row */}
                        <tfoot className="sticky bottom-0 z-10 bg-gray-100 font-bold border-t-2 border-gray-300">
                            <tr>
                                <td className="p-3 text-gray-900 sticky left-0 z-20 bg-gray-100 uppercase tracking-wider text-xs">
                                    TOTAL
                                </td>
                                {statuses.map((st) => {
                                    const colTotal = rows.reduce(
                                        (acc, r) => acc + (r.statusCounts?.[st.statusId] ?? 0),
                                        0
                                    );
                                    return (
                                        <td
                                            key={st.statusId}
                                            className="p-2.5 text-center text-gray-900 text-xs font-bold"
                                        >
                                            {colTotal > 0 ? (
                                                <span className="inline-flex items-center justify-center px-2 py-0.5 rounded font-bold text-gray-900 bg-white border border-gray-300 shadow-2xs">
                                                    {colTotal}
                                                </span>
                                            ) : (
                                                <span className="text-gray-400 font-normal">0</span>
                                            )}
                                        </td>
                                    );
                                })}
                                <td className="p-3 text-center font-extrabold text-indigo-900 bg-indigo-100/60 border-l border-indigo-200">
                                    {totalAllotted}
                                </td>
                                <td className="p-3 text-center font-extrabold text-emerald-900 bg-emerald-100/60 border-l border-emerald-200">
                                    {totalAvailed}
                                </td>
                            </tr>
                        </tfoot>
                    </table>
                </div>
            )}
        </div>
    );
};

const CounselorDetails = () => {
    const { id } = useParams();
    const navigate = useNavigate();
    const { showToast } = useAppContext();
    const { hasPermission } = usePermissions();

    // detail state
    const [details, setDetails] = useState(null);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState(null);

    // Lead Matrices state
    const [courseMatrix, setCourseMatrix] = useState({ statuses: [], rows: [] });
    const [courseMatrixLoading, setCourseMatrixLoading] = useState(false);
    const [programMatrix, setProgramMatrix] = useState({ statuses: [], rows: [] });
    const [programMatrixLoading, setProgramMatrixLoading] = useState(false);

    // dashboard card data
    const [dashData, setDashData] = useState({ leadSource: [], courseType: [], board: [], grade: [] });

    // filter / table state - support multiple active filters
    const [activeFilters, setActiveFilters] = useState([]); // Array of { type, value, label }
    const [tableData, setTableData] = useState([]);
    const [tableLoading, setTableLoading] = useState(false);

    // filter request for cards
    const [filterRequest, setFilterRequest] = useState({ assignedUserIds: id });

    // server-side pagination & sorting
    const [tablePage, setTablePage] = useState(0);
    const [tableSize, setTableSize] = useState(10);
    const [tableTotalElements, setTableTotalElements] = useState(0);
    const [tableTotalPages, setTableTotalPages] = useState(0);
    const [tableSortBy, setTableSortBy] = useState('createdAt');
    const [tableSortDir, setTableSortDir] = useState('desc');

    // remark modal
    const [isRemarkModalOpen, setIsRemarkModalOpen] = useState(false);
    const [selectedLeadForRemark, setSelectedLeadForRemark] = useState(null);

    // row selection & assign modal
    const [selectedRows, setSelectedRows] = useState(new Set());
    const [isAssignModalOpen, setIsAssignModalOpen] = useState(false);
    const [autoSelectCount, setAutoSelectCount] = useState('');
    const pendingAutoSelectRef = useRef(null);

    // lead filter drawer state
    const [isFilterDrawerOpen, setIsFilterDrawerOpen] = useState(false);
    const [appliedFilters, setAppliedFilters] = useState(() => ({
        ...DEFAULT_LEAD_FILTERS,
        assignedUserIds: id ? [id] : [] // Always set to current counselor
    }));

    // dropdown lookups for filter drawer
    const [lookups, setLookups] = useState({
        sources: [],
        courseTypes: [],
        courses: [],
        departments: [],
        users: [],
        boards: [],
        grades: [],
        statuses: [],
    });

    // reassign modal
    const [isReassignModalOpen, setIsReassignModalOpen] = useState(false);
    const [reassignDataType, setReassignDataType] = useState('leads'); // 'leads' or 'followups'

    // follow-up table state
    const [followUpData, setFollowUpData] = useState([]);
    const [followUpLoading, setFollowUpLoading] = useState(false);
    const [followUpPage, setFollowUpPage] = useState(0);
    const [followUpSize, setFollowUpSize] = useState(10);
    const [followUpTotalElements, setFollowUpTotalElements] = useState(0);
    const [followUpTotalPages, setFollowUpTotalPages] = useState(0);

    // reassignable leads state
    const [reassignableLeadsData, setReassignableLeadsData] = useState([]);
    const [reassignableLeadsLoading, setReassignableLeadsLoading] = useState(false);
    const [reassignableLeadsTotalElements, setReassignableLeadsTotalElements] = useState(0);
    const [reassignableLeadsTotalPages, setReassignableLeadsTotalPages] = useState(0);
    const [reassignableLeadsPage, setReassignableLeadsPage] = useState(0);
    const [reassignableLeadsSize, setReassignableLeadsSize] = useState(10);
    const [showReassignableLeads, setShowReassignableLeads] = useState(false);
    const [reassignableLeadsSelectedRows, setReassignableLeadsSelectedRows] = useState(new Set());
    const [reassignableLeadsAutoSelectCount, setReassignableLeadsAutoSelectCount] = useState('');
    const reassignableLeadsPendingAutoSelectRef = useRef(null);

    // reassignable follow-ups state
    const [reassignableFollowUpsData, setReassignableFollowUpsData] = useState([]);
    const [reassignableFollowUpsLoading, setReassignableFollowUpsLoading] = useState(false);
    const [reassignableFollowUpsTotalElements, setReassignableFollowUpsTotalElements] = useState(0);
    const [reassignableFollowUpsTotalPages, setReassignableFollowUpsTotalPages] = useState(0);
    const [reassignableFollowUpsPage, setReassignableFollowUpsPage] = useState(0);
    const [reassignableFollowUpsSize, setReassignableFollowUpsSize] = useState(10);
    const [showReassignableFollowUps, setShowReassignableFollowUps] = useState(false);
    const [reassignableFollowUpsSelectedRows, setReassignableFollowUpsSelectedRows] = useState(new Set());
    const [reassignableFollowUpsAutoSelectCount, setReassignableFollowUpsAutoSelectCount] = useState('');
    const reassignableFollowUpsPendingAutoSelectRef = useRef(null);

    // refs for scrolling to tables
    const reassignableLeadsRef = useRef(null);
    const reassignableFollowUpsRef = useRef(null);

    // ── fetch counselor details ──
    useEffect(() => {
        if (!id) return;
        const run = async () => {
            setLoading(true);
            try {
                const res = await getCounselorById(id);
                setDetails(res?.data?.data || res?.data || {});
            } catch (err) {
                const msg = err?.message || 'Failed to fetch counselor details';
                setError(msg);
                showToast(msg, 'error');
            } finally {
                setLoading(false);
            }
        };
        run();
    }, [id, showToast]);

    // ── fetch dashboard breakdown data ──
    useEffect(() => {
        if (!id) return;
        const fetchDashboardData = async () => {
            const params = { assignedUserIds: id };
            try {
                const [sourceRes, courseTypeRes, boardRes, gradeRes] = await Promise.all([
                    getLeadSourceBreakdown(params).catch(() => null),
                    getCourseTypesBreakdown(params).catch(() => null),
                    getBoardBreakdown(params).catch(() => null),
                    getGradeBreakdown(params).catch(() => null),
                ]);
                const toArr = (res) => res?.data?.data || res?.data || [];
                setDashData({
                    leadSource: toArr(sourceRes),
                    courseType: toArr(courseTypeRes),
                    board: toArr(boardRes),
                    grade: toArr(gradeRes),
                });
            } catch (err) {
                console.error('Dashboard data fetch failed', err);
            }
        };
        fetchDashboardData();
    }, [id]);

    // ── fetch dropdown lookups for filter drawer ──
    useEffect(() => {
        let isCancelled = false;
        const fetchDropdowns = async () => {
            try {
                const [
                    sourcesRes,
                    courseTypesRes,
                    coursesRes,
                    deptRes,
                    usersRes,
                    boardsRes,
                    gradesRes,
                    statusesRes,
                ] = await Promise.allSettled([
                    getLeadSourcesDropdown(),
                    getCourseTypesDropdown(),
                    getCoursesDropdown(),
                    getDepartmentsDropdown(),
                    getUsersDropdown(),
                    getBoardsDropdown(),
                    getGradesDropdown(),
                    getLeadStatusesDropdown(),
                ]);

                if (!isCancelled) {
                    setLookups({
                        sources: sourcesRes.status === 'fulfilled' && sourcesRes.value?.data ? (Array.isArray(sourcesRes.value.data) ? sourcesRes.value.data : []) : [],
                        courseTypes: courseTypesRes.status === 'fulfilled' && courseTypesRes.value?.data ? (Array.isArray(courseTypesRes.value.data) ? courseTypesRes.value.data : []) : [],
                        courses: coursesRes.status === 'fulfilled' && coursesRes.value?.data ? (Array.isArray(coursesRes.value.data) ? coursesRes.value.data : []) : [],
                        departments: deptRes.status === 'fulfilled' && deptRes.value?.data ? (Array.isArray(deptRes.value.data) ? deptRes.value.data : []) : [],
                        users: usersRes.status === 'fulfilled' && usersRes.value?.data ? (Array.isArray(usersRes.value.data) ? usersRes.value.data : []) : [],
                        boards: boardsRes.status === 'fulfilled' && boardsRes.value?.data ? (Array.isArray(boardsRes.value.data) ? boardsRes.value.data : []) : [],
                        grades: gradesRes.status === 'fulfilled' && gradesRes.value?.data ? (Array.isArray(gradesRes.value.data) ? gradesRes.value.data : []) : [],
                        statuses: statusesRes.status === 'fulfilled' && statusesRes.value?.data ? (Array.isArray(statusesRes.value.data) ? statusesRes.value.data : []) : [],
                    });
                }
            } catch (err) {
                console.error('Failed to load filter dropdown lookups', err);
            }
        };

        fetchDropdowns();
        return () => {
            isCancelled = true;
        };
    }, []);

    // ── ensure assignedUserIds is always set to current counselor in appliedFilters ──
    useEffect(() => {
        setAppliedFilters(prev => ({
            ...prev,
            assignedUserIds: id ? [id] : []
        }));
    }, [id]);

    // ── fetch lead matrices ──
    const fetchCourseMatrix = useCallback(async () => {
        if (!id || !hasPermission('USER_COURSE_MATRIX_VIEW')) return;
        setCourseMatrixLoading(true);
        try {
            const res = await getCourseLeadMatrix(id);
            if (res?.data?.success && res?.data?.data) {
                setCourseMatrix(res.data.data);
            }
        } catch (err) {
            console.error('Failed to fetch course lead matrix', err);
        } finally {
            setCourseMatrixLoading(false);
        }
    }, [id, hasPermission]);

    const fetchProgramMatrix = useCallback(async () => {
        if (!id || !hasPermission('USER_PROGRAM_MATRIX_VIEW')) return;
        setProgramMatrixLoading(true);
        try {
            const res = await getProgramLeadMatrix(id);
            if (res?.data?.success && res?.data?.data) {
                setProgramMatrix(res.data.data);
            }
        } catch (err) {
            console.error('Failed to fetch program lead matrix', err);
        } finally {
            setProgramMatrixLoading(false);
        }
    }, [id, hasPermission]);

    useEffect(() => {
        fetchCourseMatrix();
    }, [fetchCourseMatrix]);

    useEffect(() => {
        fetchProgramMatrix();
    }, [fetchProgramMatrix]);

    const handleExportMatrix = (matrix, type) => {
        if (!matrix?.rows?.length) return;
        const headers = [
            `${type} Name`,
            ...(matrix.statuses || []).map((s) => s.name),
            'Total Allotted',
            'Total Availed',
        ];
        const data = matrix.rows.map((row) => {
            const rowData = [type === 'Course' ? row.courseName : row.programName];
            (matrix.statuses || []).forEach((s) => {
                rowData.push(row.statusCounts?.[s.statusId] ?? 0);
            });
            rowData.push(row.totalAllotted ?? 0);
            rowData.push(row.totalAvailed ?? 0);
            return rowData;
        });

        // Add TOTAL row
        const totalRow = ['TOTAL'];
        (matrix.statuses || []).forEach((s) => {
            const sum = matrix.rows.reduce(
                (acc, r) => acc + (r.statusCounts?.[s.statusId] ?? 0),
                0
            );
            totalRow.push(sum);
        });
        totalRow.push(
            matrix.rows.reduce((acc, r) => acc + (r.totalAllotted ?? 0), 0)
        );
        totalRow.push(
            matrix.rows.reduce((acc, r) => acc + (r.totalAvailed ?? 0), 0)
        );
        data.push(totalRow);

        const ws = XLSX.utils.aoa_to_sheet([headers, ...data]);
        const wb = XLSX.utils.book_new();
        XLSX.utils.book_append_sheet(wb, ws, `${type}_Matrix`);
        XLSX.writeFile(wb, `${type}_Lead_Status_Matrix_${id}.xlsx`);
    };

    // ── fetch leads when filters change or pagination/sort changes ──
    useEffect(() => {
        if (!id) return;
        let isCancelled = false;
        setTableLoading(true);
        fetchLeadsForCard(activeFilters, id, tablePage, tableSize, tableSortBy, tableSortDir, filterRequest)
            .then(({ content, totalElements, totalPages }) => {
                if (isCancelled) return;
                setTableData(content);
                setTableTotalElements(totalElements);
                setTableTotalPages(totalPages);
                setTableLoading(false);

                // Apply pending auto-select if set (triggered by Quick Select resize)
                if (pendingAutoSelectRef.current !== null) {
                    const pending = pendingAutoSelectRef.current;
                    pendingAutoSelectRef.current = null;
                    const topIds = content.slice(0, pending).map(lead => {
                        const rowId = typeof lead.id === 'object' ? lead.id?.id : lead.id;
                        const rowLeadId = typeof lead.leadId === 'object' ? lead.leadId?.id : lead.leadId;
                        return rowId || rowLeadId;
                    });
                    setSelectedRows(new Set(topIds));
                }
            });
        return () => {
            isCancelled = true;
        };
    }, [id, tablePage, tableSize, tableSortBy, tableSortDir, filterRequest]);

    // ── update filterRequest when activeFilters change for cards ──
    useEffect(() => {
        const newFilterRequest = {
            assignedUserIds: id,
            assignedUserIds: id ? [id] : [] // Always set to current counselor
        };

        // Add drawer-applied filters (except assignedUserIds which is forced above)
        if (appliedFilters.search) {
            newFilterRequest.search = appliedFilters.search;
        }
        if (appliedFilters.leadSourceIds && appliedFilters.leadSourceIds.length > 0) {
            newFilterRequest.leadSourceIds = appliedFilters.leadSourceIds;
        }
        if (appliedFilters.statusIds && appliedFilters.statusIds.length > 0) {
            newFilterRequest.leadStatusIds = appliedFilters.statusIds;
        }
        if (appliedFilters.boardIds && appliedFilters.boardIds.length > 0) {
            newFilterRequest.boardIds = appliedFilters.boardIds;
        }
        if (appliedFilters.gradeIds && appliedFilters.gradeIds.length > 0) {
            newFilterRequest.gradeIds = appliedFilters.gradeIds;
        }
        if (appliedFilters.courseIds && appliedFilters.courseIds.length > 0) {
            newFilterRequest.courseIds = appliedFilters.courseIds;
        }
        if (appliedFilters.courseTypeIds && appliedFilters.courseTypeIds.length > 0) {
            newFilterRequest.courseTypeIds = appliedFilters.courseTypeIds;
        }
        if (appliedFilters.departmentIds && appliedFilters.departmentIds.length > 0) {
            newFilterRequest.departmentIds = appliedFilters.departmentIds;
        }
        if (appliedFilters.allotted !== null && appliedFilters.allotted !== undefined) {
            newFilterRequest.allotted = appliedFilters.allotted;
        }
        if (appliedFilters.availed !== null && appliedFilters.availed !== undefined) {
            newFilterRequest.availed = appliedFilters.availed;
        }
        if (appliedFilters.multiSource !== null && appliedFilters.multiSource !== undefined) {
            newFilterRequest.multiSource = appliedFilters.multiSource;
        }
        if (appliedFilters.startDate) {
            newFilterRequest.startDate = appliedFilters.startDate;
        }
        if (appliedFilters.endDate) {
            newFilterRequest.endDate = appliedFilters.endDate;
        }
        if (appliedFilters.updatedFrom) {
            newFilterRequest.updatedFrom = appliedFilters.updatedFrom;
        }
        if (appliedFilters.updatedTo) {
            newFilterRequest.updatedTo = appliedFilters.updatedTo;
        }
        if (appliedFilters.availedFrom) {
            newFilterRequest.availedFrom = appliedFilters.availedFrom;
        }
        if (appliedFilters.availedTo) {
            newFilterRequest.availedTo = appliedFilters.availedTo;
        }

        // Add card-based active filters (these can override drawer filters)
        activeFilters.forEach(filter => {
            switch (filter.type) {
                case 'unallotted':
                    newFilterRequest.allotted = false;
                    break;
                case 'availed':
                    newFilterRequest.availed = true;
                    break;
                case 'allotted':
                    newFilterRequest.allotted = true;
                    break;
                case 'leadStatus':
                    if (!newFilterRequest.leadStatusIds) newFilterRequest.leadStatusIds = [];
                    if (!newFilterRequest.leadStatusIds.includes(filter.value)) {
                        newFilterRequest.leadStatusIds.push(filter.value);
                    }
                    break;
                case 'leadSource':
                    if (!newFilterRequest.leadSourceIds) newFilterRequest.leadSourceIds = [];
                    if (!newFilterRequest.leadSourceIds.includes(filter.value)) {
                        newFilterRequest.leadSourceIds.push(filter.value);
                    }
                    break;
                case 'courseType':
                    if (!newFilterRequest.courseTypeIds) newFilterRequest.courseTypeIds = [];
                    if (!newFilterRequest.courseTypeIds.includes(filter.value)) {
                        newFilterRequest.courseTypeIds.push(filter.value);
                    }
                    break;
                case 'board':
                    if (!newFilterRequest.boardIds) newFilterRequest.boardIds = [];
                    if (!newFilterRequest.boardIds.includes(filter.value)) {
                        newFilterRequest.boardIds.push(filter.value);
                    }
                    break;
                case 'grade':
                    if (!newFilterRequest.gradeIds) newFilterRequest.gradeIds = [];
                    if (!newFilterRequest.gradeIds.includes(filter.value)) {
                        newFilterRequest.gradeIds.push(filter.value);
                    }
                    break;
                // Note: counselor filter is handled by the base assignedUserIds
                default:
                    break;
            }
        });
        setFilterRequest(newFilterRequest);
    }, [activeFilters, appliedFilters, id]);

    // ── fetch follow-ups when component mounts or pagination changes ──
    useEffect(() => {
        if (!id) return;
        setFollowUpLoading(true);
        fetchFollowUpsForUser(id, followUpPage, followUpSize)
            .then(({ content, totalElements, totalPages }) => {
                setFollowUpData(content);
                setFollowUpTotalElements(totalElements);
                setFollowUpTotalPages(totalPages);
                setFollowUpLoading(false);
            });
    }, [id, followUpPage, followUpSize]);

    // ── fetch reassignable leads when shown or pagination changes ──
    useEffect(() => {
        if (!showReassignableLeads || !id) return;
        setReassignableLeadsLoading(true);
        fetchReassignableLeads(id, reassignableLeadsPage, reassignableLeadsSize)
            .then(({ content, totalElements, totalPages }) => {
                setReassignableLeadsData(content);
                setReassignableLeadsTotalElements(totalElements);
                setReassignableLeadsTotalPages(totalPages);
                setReassignableLeadsLoading(false);

                // Apply pending auto-select if set (triggered by Quick Select resize)
                if (reassignableLeadsPendingAutoSelectRef.current !== null) {
                    const pending = reassignableLeadsPendingAutoSelectRef.current;
                    reassignableLeadsPendingAutoSelectRef.current = null;
                    const topIds = content.slice(0, pending).map(lead => {
                        const rowId = typeof lead.id === 'object' ? lead.id?.id : lead.id;
                        const rowLeadId = typeof lead.leadId === 'object' ? lead.leadId?.id : lead.leadId;
                        return rowId || rowLeadId;
                    });
                    setReassignableLeadsSelectedRows(new Set(topIds));
                }

                // Scroll to the reassignable leads table
                if (reassignableLeadsRef.current) {
                    reassignableLeadsRef.current.scrollIntoView({ behavior: 'smooth', block: 'start' });
                }
            });
    }, [showReassignableLeads, id, reassignableLeadsPage, reassignableLeadsSize]);

    // ── fetch reassignable follow-ups when shown or pagination changes ──
    useEffect(() => {
        if (!showReassignableFollowUps || !id) return;
        setReassignableFollowUpsLoading(true);
        fetchReassignableFollowUps(id, reassignableFollowUpsPage, reassignableFollowUpsSize)
            .then(({ content, totalElements, totalPages }) => {
                setReassignableFollowUpsData(content);
                setReassignableFollowUpsTotalElements(totalElements);
                setReassignableFollowUpsTotalPages(totalPages);
                setReassignableFollowUpsLoading(false);

                // Apply pending auto-select if set (triggered by Quick Select resize)
                if (reassignableFollowUpsPendingAutoSelectRef.current !== null) {
                    const pending = reassignableFollowUpsPendingAutoSelectRef.current;
                    reassignableFollowUpsPendingAutoSelectRef.current = null;
                    const topIds = content.slice(0, pending).map(followUp => {
                        const rowId = typeof followUp.id === 'object' ? followUp.id?.id : followUp.id;
                        const rowFollowUpId = typeof followUp.followUpId === 'object' ? followUp.followUpId?.id : followUp.followUpId;
                        return rowId || rowFollowUpId;
                    });
                    setReassignableFollowUpsSelectedRows(new Set(topIds));
                }

                // Scroll to the reassignable follow-ups table
                if (reassignableFollowUpsRef.current) {
                    reassignableFollowUpsRef.current.scrollIntoView({ behavior: 'smooth', block: 'start' });
                }
            });
    }, [showReassignableFollowUps, id, reassignableFollowUpsPage, reassignableFollowUpsSize]);

    // ── card click handler - toggle filters on/off ──
    const handleCardClick = (card) => {
        setActiveFilters(prev => {
            // Check if this filter is already active
            const existingIndex = prev.findIndex(f => f.type === card.type && f.value === card.value);

            if (existingIndex !== -1) {
                // Remove the filter (toggle off)
                const newFilters = [...prev];
                newFilters.splice(existingIndex, 1);
                return newFilters;
            } else {
                // Add the filter (toggle on)
                // First remove any existing filter of the same type (e.g., if clicking a different board)
                const filteredByType = prev.filter(f => f.type !== card.type);
                return [...filteredByType, card];
            }
        });
        // reset pagination and selection when filters change
        setTablePage(0);
        setTableSize(10); // Reset to default page size
        setSelectedRows(new Set());
        setAutoSelectCount('');
    };

    // ── remove specific filter ──
    const handleRemoveFilter = (filterType, filterValue) => {
        setActiveFilters(prev => prev.filter(f => !(f.type === filterType && f.value === filterValue)));

        // Also update appliedFilters to match
        setAppliedFilters(prev => {
            const updated = { ...prev };
            switch (filterType) {
                case 'leadSource':
                    updated.leadSourceIds = (updated.leadSourceIds || []).filter(id => id !== filterValue);
                    break;
                case 'leadStatus':
                    updated.statusIds = (updated.statusIds || []).filter(id => id !== filterValue);
                    break;
                case 'board':
                    updated.boardIds = (updated.boardIds || []).filter(id => id !== filterValue);
                    break;
                case 'grade':
                    updated.gradeIds = (updated.gradeIds || []).filter(id => id !== filterValue);
                    break;
                case 'course':
                    updated.courseIds = (updated.courseIds || []).filter(id => id !== filterValue);
                    break;
                case 'courseType':
                    updated.courseTypeIds = (updated.courseTypeIds || []).filter(id => id !== filterValue);
                    break;
                case 'department':
                    updated.departmentIds = (updated.departmentIds || []).filter(id => id !== filterValue);
                    break;
                case 'assignedUser':
                    updated.assignedUserIds = (updated.assignedUserIds || []).filter(id => id !== filterValue);
                    break;
                case 'allotted':
                case 'unallotted':
                    updated.allotted = null;
                    break;
                case 'availed':
                case 'unavailed':
                    updated.availed = null;
                    break;
                case 'multiSource':
                case 'singleSource':
                    updated.multiSource = null;
                    break;
                case 'search':
                    updated.search = '';
                    break;
                case 'dateRange':
                    updated.startDate = '';
                    updated.endDate = '';
                    break;
                case 'updatedDateRange':
                    updated.updatedFrom = '';
                    updated.updatedTo = '';
                    break;
                case 'availedDateRange':
                    updated.availedFrom = '';
                    updated.availedTo = '';
                    break;
                default:
                    break;
            }
            return updated;
        });

        setTablePage(0);
        setTableSize(10); // Reset to default page size
        setSelectedRows(new Set());
        setAutoSelectCount('');
    };

    // ── clear all filters ──
    const handleClearAllFilters = () => {
        setActiveFilters([]);
        setAppliedFilters(DEFAULT_LEAD_FILTERS);
        setTablePage(0);
        setTableSize(10); // Reset to default page size
        setSelectedRows(new Set());
        setAutoSelectCount('');
    };

    // ── handle switch lead button click ──
    const handleSwitchLead = () => {
        setReassignableLeadsPage(0);
        setReassignableLeadsAutoSelectCount('');
        setReassignableLeadsSelectedRows(new Set());
        setShowReassignableLeads(true);
    };

    // ── handle switch follow-up button click ──
    const handleSwitchFollowUp = () => {
        setReassignableFollowUpsPage(0);
        setReassignableFollowUpsAutoSelectCount('');
        setReassignableFollowUpsSelectedRows(new Set());
        setShowReassignableFollowUps(true);
    };

    // ── get current filter label for display ──
    const getFilterLabel = () => {
        if (activeFilters.length === 0) return 'All Leads';
        if (activeFilters.length === 1) return activeFilters[0].label;
        return `Filtered (${activeFilters.length})`;
    };

    // ── row selection handlers ──
    const handleToggleRow = (rowId) => {
        setSelectedRows(prev => {
            const next = new Set(prev);
            next.has(rowId) ? next.delete(rowId) : next.add(rowId);
            return next;
        });
    };

    const handleToggleAll = (checked, rows) => {
        setSelectedRows(prev => {
            const next = new Set(prev);
            rows.forEach(r => {
                const rowId = r.id ?? r.leadId;
                checked ? next.add(rowId) : next.delete(rowId);
            });
            return next;
        });
    };

    // ── quick select handler ──
    const handleAutoSelectCount = (e) => {
        const val = e.target.value;
        setAutoSelectCount(val);
        const count = parseInt(val, 10);
        if (!isNaN(count) && count > 0) {
            if (count <= tableData.length) {
                // Data already loaded — select immediately and sync page size
                const topIds = tableData.slice(0, count).map(lead => {
                    const rowId = typeof lead.id === 'object' ? lead.id?.id : lead.id;
                    const rowLeadId = typeof lead.leadId === 'object' ? lead.leadId?.id : lead.leadId;
                    return rowId || rowLeadId;
                });
                setSelectedRows(new Set(topIds));
                setTableSize(count);
                setTablePage(0);
            } else {
                // Need more data — resize page, store pending count, fetch will apply selection
                pendingAutoSelectRef.current = count;
                setTablePage(0);
                setTableSize(count);
            }
        } else {
            // Clear selection and reset page size to default
            setSelectedRows(new Set());
            setTableSize(10); // Reset to default page size
            setTablePage(0);
            setAutoSelectCount('');
        }
    };

    // ── convert drawer filters to activeFilters format ──
    const convertDrawerFiltersToActiveFilters = (drawerFilters) => {
        const newActiveFilters = [];

        // Add search filter if present
        if (drawerFilters.search) {
            newActiveFilters.push({
                type: 'search',
                value: drawerFilters.search,
                label: `Search: ${drawerFilters.search}`
            });
        }

        // Convert lead source IDs
        if (drawerFilters.leadSourceIds && drawerFilters.leadSourceIds.length > 0) {
            drawerFilters.leadSourceIds.forEach(sourceId => {
                const source = lookups.sources.find(s => s.id === sourceId);
                if (source) {
                    newActiveFilters.push({
                        type: 'leadSource',
                        value: sourceId,
                        label: source.name || source.code || `Source ${sourceId}`
                    });
                }
            });
        }

        // Convert status IDs
        if (drawerFilters.statusIds && drawerFilters.statusIds.length > 0) {
            drawerFilters.statusIds.forEach(statusId => {
                const status = lookups.statuses.find(s => s.id === statusId);
                if (status) {
                    newActiveFilters.push({
                        type: 'leadStatus',
                        value: statusId,
                        label: status.name || status.code || `Status ${statusId}`
                    });
                }
            });
        }

        // Convert board IDs
        if (drawerFilters.boardIds && drawerFilters.boardIds.length > 0) {
            drawerFilters.boardIds.forEach(boardId => {
                const board = lookups.boards.find(b => b.id === boardId);
                if (board) {
                    newActiveFilters.push({
                        type: 'board',
                        value: boardId,
                        label: board.name || board.code || `Board ${boardId}`
                    });
                }
            });
        }

        // Convert grade IDs
        if (drawerFilters.gradeIds && drawerFilters.gradeIds.length > 0) {
            drawerFilters.gradeIds.forEach(gradeId => {
                const grade = lookups.grades.find(g => g.id === gradeId);
                if (grade) {
                    newActiveFilters.push({
                        type: 'grade',
                        value: gradeId,
                        label: grade.name || grade.code || `Grade ${gradeId}`
                    });
                }
            });
        }

        // Convert course type IDs
        if (drawerFilters.courseTypeIds && drawerFilters.courseTypeIds.length > 0) {
            drawerFilters.courseTypeIds.forEach(courseTypeId => {
                const courseType = lookups.courseTypes.find(c => c.id === courseTypeId);
                if (courseType) {
                    newActiveFilters.push({
                        type: 'courseType',
                        value: courseTypeId,
                        label: courseType.name || courseType.code || `Course Type ${courseTypeId}`
                    });
                }
            });
        }

        // Convert course IDs
        if (drawerFilters.courseIds && drawerFilters.courseIds.length > 0) {
            drawerFilters.courseIds.forEach(courseId => {
                const course = lookups.courses.find(c => c.id === courseId);
                if (course) {
                    newActiveFilters.push({
                        type: 'course',
                        value: courseId,
                        label: course.courseName || course.name || `Course ${courseId}`
                    });
                }
            });
        }

        // Convert department IDs
        if (drawerFilters.departmentIds && drawerFilters.departmentIds.length > 0) {
            drawerFilters.departmentIds.forEach(deptId => {
                const dept = lookups.departments.find(d => d.id === deptId);
                if (dept) {
                    newActiveFilters.push({
                        type: 'department',
                        value: deptId,
                        label: dept.name || dept.code || `Department ${deptId}`
                    });
                }
            });
        }

        // Convert assigned user IDs
        if (drawerFilters.assignedUserIds && drawerFilters.assignedUserIds.length > 0) {
            drawerFilters.assignedUserIds.forEach(userId => {
                const user = lookups.users.find(u => u.id === userId);
                if (user) {
                    newActiveFilters.push({
                        type: 'assignedUser',
                        value: userId,
                        label: `${user.firstName || ''} ${user.lastName || ''}`.trim() || user.username || `User ${userId}`
                    });
                }
            });
        }

        // Convert allotted status
        if (drawerFilters.allotted === true) {
            newActiveFilters.push({
                type: 'allotted',
                value: true,
                label: 'Allotted'
            });
        } else if (drawerFilters.allotted === false) {
            newActiveFilters.push({
                type: 'unallotted',
                value: false,
                label: 'Unallotted'
            });
        }

        // Convert availed status
        if (drawerFilters.availed === true) {
            newActiveFilters.push({
                type: 'availed',
                value: true,
                label: 'Availed'
            });
        } else if (drawerFilters.availed === false) {
            newActiveFilters.push({
                type: 'unavailed',
                value: false,
                label: 'Unavailed'
            });
        }

        // Convert multi-source status
        if (drawerFilters.multiSource === true) {
            newActiveFilters.push({
                type: 'multiSource',
                value: true,
                label: 'Multi-Source Only'
            });
        } else if (drawerFilters.multiSource === false) {
            newActiveFilters.push({
                type: 'singleSource',
                value: false,
                label: 'Single Source'
            });
        }

        // Convert date ranges
        if (drawerFilters.startDate || drawerFilters.endDate) {
            newActiveFilters.push({
                type: 'dateRange',
                value: { start: drawerFilters.startDate, end: drawerFilters.endDate },
                label: `Created: ${drawerFilters.startDate || '...'} to ${drawerFilters.endDate || '...'}`
            });
        }

        if (drawerFilters.updatedFrom || drawerFilters.updatedTo) {
            newActiveFilters.push({
                type: 'updatedDateRange',
                value: { start: drawerFilters.updatedFrom, end: drawerFilters.updatedTo },
                label: `Updated: ${drawerFilters.updatedFrom || '...'} to ${drawerFilters.updatedTo || '...'}`
            });
        }

        if (drawerFilters.availedFrom || drawerFilters.availedTo) {
            newActiveFilters.push({
                type: 'availedDateRange',
                value: { start: drawerFilters.availedFrom, end: drawerFilters.availedTo },
                label: `Availed: ${drawerFilters.availedFrom || '...'} to ${drawerFilters.availedTo || '...'}`
            });
        }

        return newActiveFilters;
    };

    // ── handle drawer filter apply ──
    const handleDrawerApply = (drawerFilters) => {
        // Set the applied filters from drawer with assignedUserIds (always set to current counselor)
        const filtersWithCounselor = {
            ...drawerFilters,
            assignedUserIds: id ? [id] : [] // Always set to current counselor, user cannot change it
        };
        setAppliedFilters(filtersWithCounselor);

        // Convert drawer filters to activeFilters format for display
        const newActiveFilters = convertDrawerFiltersToActiveFilters(drawerFilters);

        // Replace all activeFilters with drawer filters (drawer takes precedence)
        setActiveFilters(newActiveFilters);
        setTablePage(0);
        setTableSize(10); // Reset to default page size
        setSelectedRows(new Set());
        setAutoSelectCount('');
        setIsFilterDrawerOpen(false);
    };

    // ── reassignable leads row selection handlers ──
    const handleReassignableLeadsToggleRow = (rowId) => {
        setReassignableLeadsSelectedRows(prev => {
            const next = new Set(prev);
            next.has(rowId) ? next.delete(rowId) : next.add(rowId);
            return next;
        });
    };

    const handleReassignableLeadsToggleAll = (checked, rows) => {
        setReassignableLeadsSelectedRows(prev => {
            const next = new Set(prev);
            rows.forEach(r => {
                const rowId = r.id ?? r.leadId;
                checked ? next.add(rowId) : next.delete(rowId);
            });
            return next;
        });
    };

    // ── reassignable follow-ups row selection handlers ──
    const handleReassignableFollowUpsToggleRow = (rowId) => {
        setReassignableFollowUpsSelectedRows(prev => {
            const next = new Set(prev);
            next.has(rowId) ? next.delete(rowId) : next.add(rowId);
            return next;
        });
    };

    const handleReassignableFollowUpsToggleAll = (checked, rows) => {
        setReassignableFollowUpsSelectedRows(prev => {
            const next = new Set(prev);
            rows.forEach(r => {
                const rowId = r.id ?? r.followUpId;
                checked ? next.add(rowId) : next.delete(rowId);
            });
            return next;
        });
    };

    // ── quick select handler for reassignable leads ──
    const handleReassignableLeadsAutoSelectCount = (e) => {
        const val = e.target.value;
        setReassignableLeadsAutoSelectCount(val);
        const count = parseInt(val, 10);
        if (!isNaN(count) && count > 0) {
            if (count <= reassignableLeadsData.length) {
                // Data already loaded — select immediately and sync page size
                const topIds = reassignableLeadsData.slice(0, count).map(lead => {
                    const rowId = typeof lead.id === 'object' ? lead.id?.id : lead.id;
                    const rowLeadId = typeof lead.leadId === 'object' ? lead.leadId?.id : lead.leadId;
                    return rowId || rowLeadId;
                });
                setReassignableLeadsSelectedRows(new Set(topIds));
                setReassignableLeadsSize(count);
                setReassignableLeadsPage(0);
            } else {
                // Need more data — resize page, store pending count, fetch will apply selection
                reassignableLeadsPendingAutoSelectRef.current = count;
                setReassignableLeadsPage(0);
                setReassignableLeadsSize(count);
            }
        } else {
            // Clear selection and reset page size to default
            setReassignableLeadsSelectedRows(new Set());
            setReassignableLeadsSize(10);
            setReassignableLeadsPage(0);
            setReassignableLeadsAutoSelectCount('');
        }
    };

    // ── quick select handler for reassignable follow-ups ──
    const handleReassignableFollowUpsAutoSelectCount = (e) => {
        const val = e.target.value;
        setReassignableFollowUpsAutoSelectCount(val);
        const count = parseInt(val, 10);
        if (!isNaN(count) && count > 0) {
            if (count <= reassignableFollowUpsData.length) {
                // Data already loaded — select immediately and sync page size
                const topIds = reassignableFollowUpsData.slice(0, count).map(followUp => {
                    const rowId = typeof followUp.id === 'object' ? followUp.id?.id : followUp.id;
                    const rowFollowUpId = typeof followUp.followUpId === 'object' ? followUp.followUpId?.id : followUp.followUpId;
                    return rowId || rowFollowUpId;
                });
                setReassignableFollowUpsSelectedRows(new Set(topIds));
                setReassignableFollowUpsSize(count);
                setReassignableFollowUpsPage(0);
            } else {
                // Need more data — resize page, store pending count, fetch will apply selection
                reassignableFollowUpsPendingAutoSelectRef.current = count;
                setReassignableFollowUpsPage(0);
                setReassignableFollowUpsSize(count);
            }
        } else {
            // Clear selection and reset page size to default
            setReassignableFollowUpsSelectedRows(new Set());
            setReassignableFollowUpsSize(10);
            setReassignableFollowUpsPage(0);
            setReassignableFollowUpsAutoSelectCount('');
        }
    };

    // ── remark modal handlers ──
    const openRemarkModal = (lead) => { setSelectedLeadForRemark(lead); setIsRemarkModalOpen(true); };
    const closeRemarkModal = () => { setIsRemarkModalOpen(false); setSelectedLeadForRemark(null); };

    // ── reassign modal handler ──
    const handleReassign = async (payload) => {
        try {
            // After successful reassignment, clear selected rows and refresh data
            if (reassignDataType === 'leads') {
                setSelectedRows(new Set());
                setReassignableLeadsSelectedRows(new Set());
                setReassignableLeadsAutoSelectCount('');
                setTablePage((prev) => prev);
                setReassignableLeadsPage((prev) => prev);
            } else {
                setReassignableFollowUpsSelectedRows(new Set());
                setReassignableFollowUpsAutoSelectCount('');
                setReassignableFollowUpsPage((prev) => prev);
            }

            return Promise.resolve();
        } catch (error) {
            console.error('Reassign failed:', error);
            throw error;
        }
    };

    // ── lead table sort handler ──
    const handleLeadSort = (columnKey, direction) => {
        const fieldMap = {
            leadCode: 'leadCode',
            lead: 'fullName',
            interestedCourses: 'interestedCourses',
            source: 'source.name',
            currentStatus: 'currentStatus',
            assignedTo: 'assignedTo',
            nextFollowUpDate: 'nextFollowUpDate',
            createdBy: 'createdAt',
        };
        setTableSortBy(fieldMap[columnKey] || columnKey);
        setTableSortDir(direction);
        setTablePage(0);
    };

    /* ── Color + Initials helpers ── */
    const getColor = (str = '') => {
        const colors = ['#7C3AED', '#0891B2', '#16A34A', '#EA580C', '#DB2777', '#0369A1', '#2563EB'];
        let hash = 0;
        for (let i = 0; i < str.length; i++) {
            hash = str.charCodeAt(i) + ((hash << 5) - hash);
        }
        return colors[Math.abs(hash) % colors.length];
    };

    const getInitials = (first = '', last = '') => {
        if (first && last) return `${first.charAt(0)}${last.charAt(0)}`.toUpperCase();
        if (first) return first.slice(0, 2).toUpperCase();
        return 'U';
    };

    const fullName = details
        ? (details.name || `${details.firstName || ''} ${details.lastName || ''}`.trim() || 'Unknown')
        : '';

    const isActive = details?.isActive !== false;

    // ── fetch all leads data for download ──
    const fetchAllLeadsForDownload = async () => {
        if (!id) return [];

        const allLeads = [];
        let page = 0;
        let hasMore = true;

        const params = {
            assignedUserIds: id,
            sortBy: tableSortBy || 'createdAt',
            sortDirection: tableSortDir || 'desc',
            size: 100, // Fetch larger pages for download
        };

        // Apply current filters
        const convertFilterRequest = (request) => {
            const converted = { ...request };

            if (converted.leadStatusIds?.length === 1) {
                converted.statusId = converted.leadStatusIds[0];
                delete converted.leadStatusIds;
            }

            if (converted.boardIds?.length === 1) {
                converted.boardId = converted.boardIds[0];
                delete converted.boardIds;
            }

            if (converted.gradeIds?.length === 1) {
                converted.gradeId = converted.gradeIds[0];
                delete converted.gradeIds;
            }

            if (converted.courseTypeIds?.length === 1) {
                converted.courseTypeId = converted.courseTypeIds[0];
                delete converted.courseTypeIds;
            }

            if (converted.leadSourceIds?.length === 1) {
                converted.leadSourceId = converted.leadSourceIds[0];
                delete converted.leadSourceIds;
            }

            return converted;
        };

        Object.assign(params, convertFilterRequest(filterRequest));

        try {
            while (hasMore) {
                const res = await axiosInstance.get(ApiRoutes.Lead.getAllLeads, {
                    params: { ...params, page }
                });
                const d = res?.data?.data || res?.data || {};
                const content = d.content ?? (Array.isArray(d) ? d : []);

                allLeads.push(...content);

                const totalPages = d.totalPages ?? 0;
                hasMore = page < totalPages - 1;
                page++;
            }

            return allLeads;
        } catch (err) {
            console.error('Failed to fetch all leads for download', err);
            return [];
        }
    };

    // ── fetch all follow-ups data for download ──
    const fetchAllFollowUpsForDownload = async () => {
        if (!id) return [];

        const allFollowUps = [];
        let page = 0;
        let hasMore = true;

        const params = {
            sortBy: 'followUpDate',
            sortDirection: 'desc',
            size: 100,
        };

        try {
            while (hasMore) {
                const url = ApiRoutes.FollowUp.getByUser.replace('{userId}', id);
                const res = await axiosInstance.get(url, { params: { ...params, page } });
                const d = res?.data?.data || res?.data || {};
                const content = d.content ?? (Array.isArray(d) ? d : []);

                allFollowUps.push(...content);

                const totalPages = d.totalPages ?? 0;
                hasMore = page < totalPages - 1;
                page++;
            }

            return allFollowUps;
        } catch (err) {
            console.error('Failed to fetch all follow-ups for download', err);
            return [];
        }
    };

    // ── download Excel function for All Leads table ──
    const downloadLeadsExcel = async () => {
        try {
            showToast('Fetching all leads data for download...', 'info');

            // Fetch all leads data
            const allLeads = await fetchAllLeadsForDownload();

            if (allLeads.length === 0) {
                showToast('No data available to download', 'error');
                return;
            }

            // Flatten the table data for Excel export
            const excelData = allLeads.map((lead, index) => {
                return {
                    'S.No': index + 1,
                    'Lead Code': typeof lead.leadCode === 'object' ? lead.leadCode?.code || lead.leadCode?.name || 'N/A' : lead.leadCode || 'N/A',
                    'Lead Name': typeof lead.fullName === 'object' ? lead.fullName?.name || lead.fullName?.firstName || 'N/A' : lead.fullName || 'N/A',
                    'Phone Number': lead.phoneNumber || 'N/A',
                    'Email': lead.email || 'N/A',
                    'Course': (() => { const c = lead.interestedCourses?.[0]; return (c && typeof c === 'object') ? (c.courseName || c.name || 'N/A') : lead.course?.courseName || 'N/A'; })(),
                    'Source': Array.isArray(lead.leadSources) && lead.leadSources.length > 0
                        ? lead.leadSources.map(s => s?.name || s?.code || 'N/A').join(', ')
                        : lead.sourceDetails || 'N/A',
                    'Status': typeof lead.currentStatus === 'object' ? lead.currentStatus?.name || lead.currentStatus?.code || 'N/A' : lead.currentStatus || 'N/A',
                    'Counselor': typeof lead.assignedTo === 'object' ? `${lead.assignedTo.firstName || ''} ${lead.assignedTo.lastName || ''}`.trim() || 'Not Allotted' : lead.assignedTo || 'Not Allotted',
                    'Follow-up Date': lead.nextFollowUpDate ? new Date(lead.nextFollowUpDate).toLocaleDateString() : 'None',
                    'Created By': typeof lead.createdBy === 'object' ? `${lead.createdBy.firstName || ''} ${lead.createdBy.lastName || ''}`.trim() || 'N/A' : lead.createdBy || 'N/A',
                    'Created Date': lead.createdAt ? new Date(lead.createdAt).toLocaleDateString() : 'N/A',
                    'Remarks': lead.remarks || 'N/A',
                    'City': typeof lead.city === 'object' ? lead.city?.name || '' : lead.city || 'N/A',
                    'State': typeof lead.state === 'object' ? lead.state?.name || '' : lead.state || 'N/A',
                    'Country': typeof lead.country === 'object' ? lead.country?.name || '' : lead.country || 'N/A'
                };
            });

            // Create worksheet
            const worksheet = XLSX.utils.json_to_sheet(excelData);

            // Create workbook
            const workbook = XLSX.utils.book_new();
            XLSX.utils.book_append_sheet(workbook, worksheet, 'All Leads');

            // Generate filename with timestamp
            const timestamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
            const filename = `counselor_all_leads_${timestamp}.xlsx`;

            // Download the file
            XLSX.writeFile(workbook, filename);

            showToast(`Excel file downloaded successfully with ${allLeads.length} records`);
        } catch (error) {
            console.error('Error downloading Excel:', error);
            showToast('Failed to download Excel file', 'error');
        }
    };

    // ── download Excel function for Follow-up table ──
    const downloadFollowUpsExcel = async () => {
        try {
            showToast('Fetching all follow-ups data for download...', 'info');

            // Fetch all follow-ups data
            const allFollowUps = await fetchAllFollowUpsForDownload();

            if (allFollowUps.length === 0) {
                showToast('No follow-up data available to download', 'error');
                return;
            }

            // Flatten the follow-up data for Excel export
            const excelData = allFollowUps.map((followUp, index) => {
                return {
                    'S.No': index + 1,
                    'Lead Code': followUp.leadCode || 'N/A',
                    'Lead Name': followUp.leadFullName || 'N/A',
                    'Follow-up Date': followUp.followUpDate ? new Date(followUp.followUpDate).toLocaleDateString() : 'N/A',
                    'Remarks': followUp.remarks || 'N/A',
                    'Status': followUp.status || 'N/A',
                    'Completed': followUp.completed ? 'Yes' : 'No',
                    'Completed At': followUp.completedAt ? new Date(followUp.completedAt).toLocaleDateString() : 'N/A',
                };
            });

            // Create worksheet
            const worksheet = XLSX.utils.json_to_sheet(excelData);

            // Create workbook
            const workbook = XLSX.utils.book_new();
            XLSX.utils.book_append_sheet(workbook, worksheet, 'Follow-ups');

            // Generate filename with timestamp
            const timestamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
            const filename = `counselor_followups_${timestamp}.xlsx`;

            // Download the file
            XLSX.writeFile(workbook, filename);

            showToast(`Follow-ups Excel file downloaded successfully with ${allFollowUps.length} records`);
        } catch (error) {
            console.error('Error downloading follow-ups Excel:', error);
            showToast('Failed to download follow-ups Excel file', 'error');
        }
    };

    return (
        <div className="block p-4 sm:p-6">
            {/* ── Page Header ── */}
            <div className="flex flex-wrap items-start justify-between gap-3 mb-6">
                <div className="flex items-center gap-3">
                    <button
                        className="p-1.5 hover:bg-gray-100 rounded-lg transition-colors border border-transparent hover:border-gray-200"
                        onClick={() => navigate(-1)}
                    >
                        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                            <polyline points="15 18 9 12 15 6" />
                        </svg>
                    </button>
                    <div>
                        <h1 className="text-xl font-bold text-gray-900 leading-tight">
                            {details?.roles && (details.roles.includes('SUPER_ADMIN') || details.roles.includes('ADMIN'))
                                ? 'User Details'
                                : details?.roles && details.roles.includes('HOD')
                                    ? 'HOD Details'
                                    : 'Counselor Details'}
                        </h1>
                        <p className="text-sm text-gray-500 mt-1">
                            View comprehensive details, allocation, and activity records for this {details?.roles && (details.roles.includes('SUPER_ADMIN') || details.roles.includes('ADMIN')) ? 'user' : 'counselor'}
                        </p>
                    </div>
                </div>
                <div className="flex gap-2">
                    {/* Download Excel for All Leads */}
                    <button
                        className="flex items-center gap-1.5"
                        style={{ backgroundColor: '#10b981', color: 'white', border: 'none', padding: '4px 10px', fontSize: '12px', borderRadius: '4px', cursor: 'pointer', boxShadow: 'none' }}
                        onClick={downloadLeadsExcel}
                        disabled={tableTotalElements === 0}
                    >
                        <svg
                            width="10"
                            height="10"
                            viewBox="0 0 24 24"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="2"
                        >
                            <path d="M21 15v4a2 2 0 01-2 2H5a2 2 0 01-2-2v-4M7 10l5 5 5-5M12 15V3" />
                        </svg>
                        Download Leads
                    </button>
                </div>
            </div>

            {/* ── States ── */}
            {loading ? (
                <div className="bg-white border border-gray-200 rounded-xl p-6 shadow-sm">
                    <div className="flex items-center justify-center py-12 gap-3 text-gray-500">
                        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"
                            style={{ animation: 'spin 1s linear infinite' }}>
                            <path d="M21 12a9 9 0 11-6.219-8.56" />
                        </svg>
                        <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
                        Loading counselor details…
                    </div>
                </div>
            ) : error ? (
                <div className="bg-white border border-gray-200 rounded-xl p-6 shadow-sm">
                    <div className="flex items-center justify-center py-12 text-red-500">{error}</div>
                </div>
            ) : (
                <>
                    {/* ── Details Card ── */}
                    {details && (
                        <div className="bg-white border border-gray-200 rounded-xl p-6 shadow-sm">
                            {/* ── Avatar + Name Header ── */}
                            <div className="flex flex-col sm:flex-row items-start gap-5 mb-8 pb-6 border-b border-gray-100">
                                <div
                                    className="w-16 h-16 rounded-xl flex items-center justify-center text-white text-2xl font-bold shadow-md flex-shrink-0"
                                    style={{ backgroundColor: getColor(fullName) }}
                                >
                                    {getInitials(details.firstName || fullName, details.lastName || '')}
                                </div>

                                <div className="flex-1">
                                    <h2 className="text-2xl font-extrabold text-gray-900 mb-2">{fullName}</h2>
                                    <div className="flex flex-wrap gap-2 items-center">
                                        <span className={`text-[10px] font-bold px-2.5 py-1 rounded-full border uppercase tracking-wide ${isActive
                                            ? 'bg-green-50 text-green-700 border-green-200'
                                            : 'bg-red-50 text-red-700 border-red-200'
                                            }`}>
                                            {isActive ? 'Active' : 'Inactive'}
                                        </span>
                                        <span className="bg-gray-50 text-gray-500 text-[10px] font-medium px-2.5 py-1 rounded-full border border-gray-200">
                                            ID: {details?.id || 'N/A'}
                                        </span>
                                        {(details?.role?.name || details?.role) && (
                                            <span className="bg-blue-50 text-blue-600 text-[10px] font-medium px-2.5 py-1 rounded-full border border-blue-200">
                                                {details?.role?.name || details?.role}
                                            </span>
                                        )}
                                    </div>
                                </div>
                            </div>

                            {/* ── Details Grid ── */}
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                                {/* Email */}
                                <div className="bg-gray-50 p-4 rounded-xl border border-gray-100 shadow-sm hover:shadow-md transition-all">
                                    <div className="text-[11px] font-bold text-gray-400 uppercase tracking-wider mb-2">
                                        Email Address
                                    </div>
                                    <div className="text-sm font-semibold text-gray-800">
                                        {details?.email || 'N/A'}
                                    </div>
                                </div>

                                {/* Contact */}
                                <div className="bg-gray-50 p-4 rounded-xl border border-gray-100 shadow-sm hover:shadow-md transition-all">
                                    <div className="text-[11px] font-bold text-gray-400 uppercase tracking-wider mb-2">
                                        Contact Number
                                    </div>
                                    <div className="text-sm font-semibold text-gray-800">
                                        {details?.mobileNo || details?.phone || 'N/A'}
                                    </div>
                                </div>

                                {/* Department */}
                                <div className="bg-gray-50 p-4 rounded-xl border border-gray-100 shadow-sm hover:shadow-md transition-all">
                                    <div className="text-[11px] font-bold text-gray-400 uppercase tracking-wider mb-2">
                                        Department
                                    </div>
                                    <div className="text-sm font-semibold text-gray-800">
                                        {details?.departments && details.departments.length > 0
                                            ? details.departments.map(dept => dept.name).join(', ')
                                            : details?.department || 'N/A'}
                                    </div>
                                </div>

                                {/* Roles */}
                                <div className="bg-gray-50 p-4 rounded-xl border border-gray-100 shadow-sm hover:shadow-md transition-all">
                                    <div className="text-[11px] font-bold text-gray-400 uppercase tracking-wider mb-2">
                                        Roles
                                    </div>
                                    <div className="text-sm font-semibold text-gray-800">
                                        {details?.roles && details.roles.length > 0
                                            ? details.roles.join(', ')
                                            : details?.role?.name || details?.role || 'N/A'}
                                    </div>
                                </div>

                                {/* Username */}
                                <div className="bg-gray-50 p-4 rounded-xl border border-gray-100 shadow-sm hover:shadow-md transition-all">
                                    <div className="text-[11px] font-bold text-gray-400 uppercase tracking-wider mb-2">
                                        Username
                                    </div>
                                    <div className="text-sm font-semibold text-gray-800">
                                        {details?.username || details?.userName || 'N/A'}
                                    </div>
                                </div>

                                {/* Last Login */}
                                <div className="bg-gray-50 p-4 rounded-xl border border-gray-100 shadow-sm hover:shadow-md transition-all">
                                    <div className="text-[11px] font-bold text-gray-400 uppercase tracking-wider mb-2">
                                        Last Login
                                    </div>
                                    <div className="text-sm font-semibold text-gray-800">
                                        {details?.lastLogin
                                            ? new Date(details.lastLogin).toLocaleString()
                                            : 'N/A'}
                                    </div>
                                </div>

                                {/* Created At */}
                                <div className="bg-gray-50 p-4 rounded-xl border border-gray-100 shadow-sm hover:shadow-md transition-all">
                                    <div className="text-[11px] font-bold text-gray-400 uppercase tracking-wider mb-2">
                                        Created At
                                    </div>
                                    <div className="text-sm font-semibold text-gray-800">
                                        {details?.createdAt
                                            ? new Date(details.createdAt).toLocaleString()
                                            : 'N/A'}
                                    </div>
                                </div>

                                {/* Updated At */}
                                <div className="bg-gray-50 p-4 rounded-xl border border-gray-100 shadow-sm hover:shadow-md transition-all">
                                    <div className="text-[11px] font-bold text-gray-400 uppercase tracking-wider mb-2">
                                        Last Updated
                                    </div>
                                    <div className="text-sm font-semibold text-gray-800">
                                        {details?.updatedAt
                                            ? new Date(details.updatedAt).toLocaleString()
                                            : 'N/A'}
                                    </div>
                                </div>

                                {/* Address */}
                                {details?.address && (
                                    <div className="md:col-span-2 bg-gray-50 p-4 rounded-xl border border-gray-100 shadow-sm hover:shadow-md transition-all">
                                        <div className="text-[11px] font-bold text-gray-400 uppercase tracking-wider mb-2">
                                            Address
                                        </div>
                                        <div className="text-sm font-semibold text-gray-800 leading-relaxed">
                                            {details.address}
                                        </div>
                                    </div>
                                )}
                            </div>
                        </div>
                    )}

                    {/* ── Dashboard Cards ── */}
                    <div className="mb-8 mt-6">
                        {/* Allocation Cards in single row */}
                        <div className="flex flex-wrap gap-4 mb-6">
                            <AllottedCard
                                onCardClick={handleCardClick}
                                activeFilters={activeFilters}
                                filterRequest={filterRequest}
                                assignedUserIds={id}
                            />
                            {/* <UnallottedCard
                                onCardClick={handleCardClick}
                                activeFilters={activeFilters}
                                filterRequest={filterRequest}
                                assignedUserIds={id}
                            /> */}
                            <AvailedCard
                                onCardClick={handleCardClick}
                                activeFilters={activeFilters}
                                filterRequest={filterRequest}
                                assignedUserIds={id}
                            />
                        </div>
                        <LeadCards
                            onCardClick={handleCardClick}
                            activeFilters={activeFilters}
                            assignedUserIds={id}
                        />
                        <LeadSource
                            data={dashData.leadSource}
                            onCardClick={handleCardClick}
                            activeFilters={activeFilters}
                            assignedUserIds={id}
                        />
                        <CategorywiseCard
                            data={dashData.courseType}
                            onCardClick={handleCardClick}
                            activeFilters={activeFilters}
                            assignedUserIds={id}
                        />
                        <BoardWiseCard
                            data={dashData.board}
                            onCardClick={handleCardClick}
                            activeFilters={activeFilters}
                            assignedUserIds={id}
                        />
                        <GradWiseCard
                            data={dashData.grade}
                            onCardClick={handleCardClick}
                            activeFilters={activeFilters}
                            assignedUserIds={id}
                        />
                    </div>

                    {/* ── Course-wise & User-wise Lead Status Analytics Section ── */}
                    <CourseUserStatusAnalyticsSection
                        contextType="counselor"
                        contextId={id}
                        activeFilters={activeFilters}
                    />

                    {/* ── Filtered Lead Table ── */}
                    <div className="mt-6">
                        <div className="flex items-center justify-between mb-3 flex-wrap gap-2">
                            <div className="flex items-center gap-2 flex-wrap">
                                <div className="w-1 h-5 bg-indigo-500 rounded-full" />
                                <h3 className="text-base font-bold text-gray-900">{getFilterLabel()}</h3>
                                <span className="text-xs text-gray-400 bg-gray-100 px-2 py-0.5 rounded-full">
                                    {tableTotalElements} records
                                </span>

                                {/* Active Filters Display */}
                                {activeFilters.length > 0 && (
                                    <div className="flex items-center gap-2 flex-wrap ml-2">
                                        {activeFilters.map((filter, index) => (
                                            <div
                                                key={`${filter.type}-${filter.value}-${index}`}
                                                className="flex items-center gap-1.5 text-xs bg-indigo-50 text-indigo-700 px-2.5 py-1 rounded-full border border-indigo-200"
                                            >
                                                <span className="font-medium">{filter.label}</span>
                                                <button
                                                    onClick={() => handleRemoveFilter(filter.type, filter.value)}
                                                    className="hover:text-red-600 transition-colors"
                                                    title="Remove this filter"
                                                >
                                                    <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3">
                                                        <line x1="18" y1="6" x2="6" y2="18" />
                                                        <line x1="6" y1="6" x2="18" y2="18" />
                                                    </svg>
                                                </button>
                                            </div>
                                        ))}
                                        {activeFilters.length > 1 && (
                                            <button
                                                onClick={handleClearAllFilters}
                                                className="text-xs text-red-600 hover:text-red-800 hover:bg-red-50 px-2 py-1 rounded-full border border-red-200 transition-all"
                                            >
                                                Clear All
                                            </button>
                                        )}
                                    </div>
                                )}
                            </div>
                            <div className="flex items-center gap-2">
                                <button
                                    onClick={() => setIsFilterDrawerOpen(true)}
                                    className="flex items-center gap-1.5 text-xs font-semibold px-3 py-1.5 rounded-lg transition-all shadow-sm"
                                    style={{
                                        backgroundColor: '#9333ea',
                                        color: '#fff',
                                        cursor: 'pointer',
                                    }}
                                >
                                    <FiFilter size={13} />
                                    Advanced Filters
                                </button>
                                {hasPermission('LEAD_ASSIGN') && (
                                    <>
                                        {/* Quick Auto-select input group */}
                                        <div className="flex items-center bg-slate-50/90 border border-slate-200 rounded-lg px-2.5 py-1 text-xs text-slate-600">
                                            <span className="font-semibold text-slate-500 mr-2 select-none">Quick Select:</span>
                                            <input
                                                type="number"
                                                min="1"
                                                max={tableData.length}
                                                value={autoSelectCount}
                                                onChange={handleAutoSelectCount}
                                                onBlur={() => {
                                                    if (!autoSelectCount) {
                                                        setTableSize(10);
                                                        setTablePage(0);
                                                    }
                                                }}
                                                onWheel={(e) => e.target.blur()}
                                                placeholder="Qty"
                                                className="w-12 bg-white border border-slate-200 rounded px-1.5 py-0.5 text-xs text-center font-bold text-indigo-700 focus:outline-none focus:ring-1 focus:ring-indigo-500"
                                                title="Number of leads to auto-select from top"
                                            />
                                        </div>

                                        {/* Selected Count Badge */}
                                        {selectedRows.size > 0 && (
                                            <div className="inline-flex items-center gap-1.5 px-2.5 py-1.5 bg-emerald-50 border border-emerald-200/80 rounded-lg text-xs font-bold text-emerald-700">
                                                <FiCheckSquare size={13} className="text-emerald-600" />
                                                <span>{selectedRows.size} Selected</span>
                                            </div>
                                        )}

                                        {selectedRows.size > 0 && (
                                            <button
                                                onClick={() => {
                                                    setReassignDataType('leads');
                                                    setIsReassignModalOpen(true);
                                                }}
                                                className="flex items-center gap-1.5 text-xs font-semibold px-3 py-1.5 rounded-lg transition-all shadow-sm bg-orange-600 text-white hover:bg-orange-700"
                                            >
                                                Reassign ({selectedRows.size})
                                            </button>
                                        )}
                                    </>
                                )}
                                <button
                                    onClick={handleSwitchLead}
                                    className="flex items-center gap-1.5 text-xs font-semibold px-3 py-1.5 rounded-lg transition-all shadow-sm bg-indigo-600 text-white hover:bg-indigo-700"
                                >
                                    Switch Lead
                                </button>
                            </div>
                        </div>

                        {tableLoading ? (
                            <div className="flex justify-center items-center h-40 bg-white rounded-xl border border-gray-200">
                                <div className="animate-spin rounded-full h-7 w-7 border-b-2 border-indigo-500" />
                                <span className="ml-2 text-sm text-gray-500">Loading data...</span>
                            </div>
                        ) : (
                            <div className="card">
                                <ReusableTable
                                    columns={buildLeadColumns(tablePage, tableSize, selectedRows, handleToggleRow, handleToggleAll, tableData, hasPermission)}
                                    data={tableData}
                                    isServerSide={true}
                                    totalElements={tableTotalElements}
                                    totalPages={tableTotalPages}
                                    currentPage={tablePage + 1}
                                    rowsPerPage={tableSize}
                                    onPageChange={(newPage) => setTablePage(newPage - 1)}
                                    onRowsPerPageChange={(newSize) => { setTableSize(newSize); setTablePage(0); }}
                                    sortBy={tableSortBy}
                                    sortDirection={tableSortDir}
                                    onSort={handleLeadSort}
                                    actions={(row) => {
                                        const safeRow = {
                                            ...row,
                                            id: typeof row.id === 'object' ? row.id?.id : row.id,
                                            leadId: typeof row.leadId === 'object' ? row.leadId?.id : row.leadId,
                                        };
                                        return (
                                            <div className="flex justify-center items-center gap-3">
                                                <button
                                                    className="text-blue-500 hover:text-blue-700 transition bg-transparent border-none cursor-pointer"
                                                    title="Remark"
                                                    onClick={() => openRemarkModal(safeRow)}
                                                >
                                                    <FiMessageSquare size={18} />
                                                </button>
                                                <button
                                                    className="text-gray-500 hover:text-gray-700 transition bg-transparent border-none cursor-pointer"
                                                    title="View"
                                                    onClick={() => navigate(`/lead-detail/${safeRow?.id ?? safeRow?.leadId}`)}
                                                >
                                                    <FiEye size={18} />
                                                </button>
                                            </div>
                                        );
                                    }}
                                    emptyMessage={`No leads found for ${activeFilters.length === 1 ? `"${activeFilters[0].label}"` : 'selected filters'}`}
                                />
                            </div>
                        )}
                    </div>

                    {/* ── Reassignable Leads Table ── */}
                    {showReassignableLeads && (
                        <div className="mt-6" ref={reassignableLeadsRef}>
                            <div className="flex items-center justify-between mb-3 flex-wrap gap-2">
                                <div className="flex items-center gap-2">
                                    <div className="w-1 h-5 bg-purple-500 rounded-full" />
                                    <h3 className="text-base font-bold text-gray-900">Reassignable Leads</h3>
                                    <span className="text-xs text-gray-400 bg-gray-100 px-2 py-0.5 rounded-full">
                                        {reassignableLeadsTotalElements} records
                                    </span>
                                </div>
                                <div className="flex items-center gap-2">
                                    {/* Quick Auto-select input group */}
                                    <div className="flex items-center bg-slate-50/90 border border-slate-200 rounded-lg px-2.5 py-1 text-xs text-slate-600">
                                        <span className="font-semibold text-slate-500 mr-2 select-none">Quick Select:</span>
                                        <input
                                            type="number"
                                            min="1"
                                            max={reassignableLeadsData.length}
                                            value={reassignableLeadsAutoSelectCount}
                                            onChange={handleReassignableLeadsAutoSelectCount}
                                            onBlur={() => {
                                                if (!reassignableLeadsAutoSelectCount) {
                                                    setReassignableLeadsSize(10);
                                                    setReassignableLeadsPage(0);
                                                }
                                            }}
                                            onWheel={(e) => e.target.blur()}
                                            placeholder="Qty"
                                            className="w-12 bg-white border border-slate-200 rounded px-1.5 py-0.5 text-xs text-center font-bold text-indigo-700 focus:outline-none focus:ring-1 focus:ring-indigo-500"
                                            title="Number of leads to auto-select from top"
                                        />
                                    </div>

                                    {/* Selected Count Badge */}
                                    {reassignableLeadsSelectedRows.size > 0 && (
                                        <div className="inline-flex items-center gap-1.5 px-2.5 py-1.5 bg-emerald-50 border border-emerald-200/80 rounded-lg text-xs font-bold text-emerald-700">
                                            <FiCheckSquare size={13} className="text-emerald-600" />
                                            <span>{reassignableLeadsSelectedRows.size} Selected</span>
                                        </div>
                                    )}

                                    {reassignableLeadsSelectedRows.size > 0 && (
                                        <button
                                            onClick={() => {
                                                setReassignDataType('leads');
                                                setIsReassignModalOpen(true);
                                            }}
                                            className="flex items-center gap-1.5 text-xs font-semibold px-3 py-1.5 rounded-lg transition-all shadow-sm bg-orange-600 text-white hover:bg-orange-700"
                                        >
                                            Reassign ({reassignableLeadsSelectedRows.size})
                                        </button>
                                    )}
                                    <button
                                        onClick={() => {
                                            setShowReassignableLeads(false);
                                            setReassignableLeadsAutoSelectCount('');
                                            setReassignableLeadsSelectedRows(new Set());
                                        }}
                                        className="text-xs text-red-600 hover:text-red-800 hover:bg-red-50 px-2 py-1 rounded-full border border-red-200 transition-all"
                                    >
                                        Close
                                    </button>
                                </div>
                            </div>

                            {reassignableLeadsLoading ? (
                                <div className="flex justify-center items-center h-40 bg-white rounded-xl border border-gray-200">
                                    <div className="animate-spin rounded-full h-7 w-7 border-b-2 border-purple-500" />
                                    <span className="ml-2 text-sm text-gray-500">Loading reassignable leads...</span>
                                </div>
                            ) : (
                                <div className="card">
                                    <ReusableTable
                                        columns={buildLeadColumns(reassignableLeadsPage, reassignableLeadsSize, reassignableLeadsSelectedRows, handleReassignableLeadsToggleRow, handleReassignableLeadsToggleAll, reassignableLeadsData, hasPermission)}
                                        data={reassignableLeadsData}
                                        isServerSide={true}
                                        totalElements={reassignableLeadsTotalElements}
                                        totalPages={reassignableLeadsTotalPages}
                                        currentPage={reassignableLeadsPage + 1}
                                        rowsPerPage={reassignableLeadsSize}
                                        onPageChange={(newPage) => setReassignableLeadsPage(newPage - 1)}
                                        onRowsPerPageChange={(newSize) => { setReassignableLeadsSize(newSize); setReassignableLeadsPage(0); setReassignableLeadsAutoSelectCount(''); }}
                                        actions={(row) => {
                                            const safeRow = {
                                                ...row,
                                                id: typeof row.id === 'object' ? row.id?.id : row.id,
                                                leadId: typeof row.leadId === 'object' ? row.leadId?.id : row.leadId,
                                            };
                                            return (
                                                <div className="flex justify-center items-center gap-3">
                                                    <button
                                                        className="text-gray-500 hover:text-gray-700 transition bg-transparent border-none cursor-pointer"
                                                        title="View"
                                                        onClick={() => navigate(`/lead-detail/${safeRow?.id ?? safeRow?.leadId}`)}
                                                    >
                                                        <FiEye size={18} />
                                                    </button>
                                                </div>
                                            );
                                        }}
                                        emptyMessage="No reassignable leads found"
                                    />
                                </div>
                            )}
                        </div>
                    )}

                    {/* ── Follow-up Table ── */}
                    <div className="mt-8">
                        <div className="flex items-center justify-between mb-3 flex-wrap gap-2">
                            <div className="flex items-center gap-2">
                                <div className="w-1 h-5 bg-green-500 rounded-full" />
                                <h3 className="text-base font-bold text-gray-900">Follow-up Table</h3>
                                <span className="text-xs text-gray-400 bg-gray-100 px-2 py-0.5 rounded-full">
                                    {followUpTotalElements} records
                                </span>
                            </div>
                            <div className="flex items-center gap-2">
                                {/* Download Excel for Follow-ups */}
                                <button
                                    className="flex items-center gap-1.5"
                                    style={{ backgroundColor: '#10b981', color: 'white', border: 'none', padding: '4px 10px', fontSize: '12px', borderRadius: '4px', cursor: 'pointer', boxShadow: 'none' }}
                                    onClick={downloadFollowUpsExcel}
                                    disabled={followUpTotalElements === 0}
                                >
                                    <svg
                                        width="10"
                                        height="10"
                                        viewBox="0 0 24 24"
                                        fill="none"
                                        stroke="currentColor"
                                        strokeWidth="2"
                                    >
                                        <path d="M21 15v4a2 2 0 01-2 2H5a2 2 0 01-2-2v-4M7 10l5 5 5-5M12 15V3" />
                                    </svg>
                                    Download
                                </button>
                                <button
                                    onClick={handleSwitchFollowUp}
                                    className="flex items-center gap-1.5 text-xs font-semibold px-3 py-1.5 rounded-lg transition-all shadow-sm bg-green-600 text-white hover:bg-green-700"
                                >
                                    Switch Follow-up
                                </button>
                            </div>
                        </div>

                        {followUpLoading ? (
                            <div className="flex justify-center items-center h-40 bg-white rounded-xl border border-gray-200">
                                <div className="animate-spin rounded-full h-7 w-7 border-b-2 border-green-500" />
                                <span className="ml-2 text-sm text-gray-500">Loading follow-ups...</span>
                            </div>
                        ) : (
                            <div className="card">
                                <ReusableTable
                                    columns={buildFollowUpColumns(followUpPage, followUpSize, false, new Set(), () => { }, () => { }, followUpData)}
                                    data={followUpData}
                                    isServerSide={true}
                                    totalElements={followUpTotalElements}
                                    totalPages={followUpTotalPages}
                                    currentPage={followUpPage + 1}
                                    rowsPerPage={followUpSize}
                                    onPageChange={(newPage) => setFollowUpPage(newPage - 1)}
                                    onRowsPerPageChange={(newSize) => { setFollowUpSize(newSize); setFollowUpPage(0); }}
                                    emptyMessage="No follow-ups found"
                                />
                            </div>
                        )}
                    </div>

                    {/* ── Reassignable Follow-ups Table ── */}
                    {showReassignableFollowUps && (
                        <div className="mt-6" ref={reassignableFollowUpsRef}>
                            <div className="flex items-center justify-between mb-3 flex-wrap gap-2">
                                <div className="flex items-center gap-2">
                                    <div className="w-1 h-5 bg-orange-500 rounded-full" />
                                    <h3 className="text-base font-bold text-gray-900">Reassignable Follow-ups</h3>
                                    <span className="text-xs text-gray-400 bg-gray-100 px-2 py-0.5 rounded-full">
                                        {reassignableFollowUpsTotalElements} records
                                    </span>
                                </div>
                                <div className="flex items-center gap-2">
                                    {/* Quick Auto-select input group */}
                                    <div className="flex items-center bg-slate-50/90 border border-slate-200 rounded-lg px-2.5 py-1 text-xs text-slate-600">
                                        <span className="font-semibold text-slate-500 mr-2 select-none">Quick Select:</span>
                                        <input
                                            type="number"
                                            min="1"
                                            max={reassignableFollowUpsData.length}
                                            value={reassignableFollowUpsAutoSelectCount}
                                            onChange={handleReassignableFollowUpsAutoSelectCount}
                                            onBlur={() => {
                                                if (!reassignableFollowUpsAutoSelectCount) {
                                                    setReassignableFollowUpsSize(10);
                                                    setReassignableFollowUpsPage(0);
                                                }
                                            }}
                                            onWheel={(e) => e.target.blur()}
                                            placeholder="Qty"
                                            className="w-12 bg-white border border-slate-200 rounded px-1.5 py-0.5 text-xs text-center font-bold text-indigo-700 focus:outline-none focus:ring-1 focus:ring-indigo-500"
                                            title="Number of follow-ups to auto-select from top"
                                        />
                                    </div>

                                    {/* Selected Count Badge */}
                                    {reassignableFollowUpsSelectedRows.size > 0 && (
                                        <div className="inline-flex items-center gap-1.5 px-2.5 py-1.5 bg-emerald-50 border border-emerald-200/80 rounded-lg text-xs font-bold text-emerald-700">
                                            <FiCheckSquare size={13} className="text-emerald-600" />
                                            <span>{reassignableFollowUpsSelectedRows.size} Selected</span>
                                        </div>
                                    )}

                                    {reassignableFollowUpsSelectedRows.size > 0 && (
                                        <button
                                            onClick={() => {
                                                setReassignDataType('followups');
                                                setIsReassignModalOpen(true);
                                            }}
                                            className="flex items-center gap-1.5 text-xs font-semibold px-3 py-1.5 rounded-lg transition-all shadow-sm bg-orange-600 text-white hover:bg-orange-700"
                                        >
                                            Reassign ({reassignableFollowUpsSelectedRows.size})
                                        </button>
                                    )}
                                    <button
                                        onClick={() => {
                                            setShowReassignableFollowUps(false);
                                            setReassignableFollowUpsAutoSelectCount('');
                                            setReassignableFollowUpsSelectedRows(new Set());
                                        }}
                                        className="text-xs text-red-600 hover:text-red-800 hover:bg-red-50 px-2 py-1 rounded-full border border-red-200 transition-all"
                                    >
                                        Close
                                    </button>
                                </div>
                            </div>

                            {reassignableFollowUpsLoading ? (
                                <div className="flex justify-center items-center h-40 bg-white rounded-xl border border-gray-200">
                                    <div className="animate-spin rounded-full h-7 w-7 border-b-2 border-orange-500" />
                                    <span className="ml-2 text-sm text-gray-500">Loading reassignable follow-ups...</span>
                                </div>
                            ) : (
                                <div className="card">
                                    <ReusableTable
                                        columns={buildFollowUpColumns(reassignableFollowUpsPage, reassignableFollowUpsSize, true, reassignableFollowUpsSelectedRows, handleReassignableFollowUpsToggleRow, handleReassignableFollowUpsToggleAll, reassignableFollowUpsData)}
                                        data={reassignableFollowUpsData}
                                        isServerSide={true}
                                        totalElements={reassignableFollowUpsTotalElements}
                                        totalPages={reassignableFollowUpsTotalPages}
                                        currentPage={reassignableFollowUpsPage + 1}
                                        rowsPerPage={reassignableFollowUpsSize}
                                        onPageChange={(newPage) => setReassignableFollowUpsPage(newPage - 1)}
                                        onRowsPerPageChange={(newSize) => { setReassignableFollowUpsSize(newSize); setReassignableFollowUpsPage(0); setReassignableFollowUpsAutoSelectCount(''); }}
                                        emptyMessage="No reassignable follow-ups found"
                                    />
                                </div>
                            )}
                        </div>
                    )}

                    {/* ── Remark Modal ── */}
                    <LeadRemarkModal
                        isOpen={isRemarkModalOpen}
                        onClose={closeRemarkModal}
                        lead={selectedLeadForRemark}
                        followUpId={selectedLeadForRemark?.followUpId || selectedLeadForRemark?.nextFollowUpId || selectedLeadForRemark?.followupId}
                        onSave={() => {
                            closeRemarkModal();
                            setTablePage((p) => p);
                        }}
                    />

                    {/* ── Assign / Distribute Modal ── */}
                    <AssignLeadModal
                        isOpen={isAssignModalOpen}
                        onClose={() => setIsAssignModalOpen(false)}
                        selectedLeadIds={Array.from(selectedRows)}
                        onAssign={() => {
                            setSelectedRows(new Set());
                            setIsAssignModalOpen(false);
                            setTablePage((p) => p);
                        }}
                        filters={{
                            assignedUserIds: id ? [id] : [],
                            ...(activeFilters.some(f => f.type === 'leadStatus') && {
                                leadStatusIds: activeFilters.filter(f => f.type === 'leadStatus').map(f => f.value)
                            }),
                            ...(activeFilters.some(f => f.type === 'leadSource') && {
                                leadSourceIds: activeFilters.filter(f => f.type === 'leadSource').map(f => f.value)
                            }),
                            ...(activeFilters.some(f => f.type === 'courseType') && {
                                courseTypeIds: activeFilters.filter(f => f.type === 'courseType').map(f => f.value)
                            }),
                            ...(activeFilters.some(f => f.type === 'board') && {
                                boardIds: activeFilters.filter(f => f.type === 'board').map(f => f.value)
                            }),
                            ...(activeFilters.some(f => f.type === 'grade') && {
                                gradeIds: activeFilters.filter(f => f.type === 'grade').map(f => f.value)
                            }),
                            ...(activeFilters.some(f => f.type === 'unallotted') && {
                                allotted: false
                            }),
                            ...(activeFilters.some(f => f.type === 'availed') && {
                                availed: true
                            }),
                            ...(activeFilters.some(f => f.type === 'allotted') && {
                                allotted: true
                            }),
                        }}
                        showToast={(msg, type) => console.log(`[${type}]`, msg)}
                    />

                    {/* ── Reassign Modal ── */}
                    <ReassignModal
                        isOpen={isReassignModalOpen}
                        onClose={() => setIsReassignModalOpen(false)}
                        currentAssignedUserId={id}
                        selectedRows={reassignDataType === 'leads' ?
                            (showReassignableLeads ? reassignableLeadsSelectedRows : selectedRows) :
                            reassignableFollowUpsSelectedRows}
                        dataType={reassignDataType}
                        showToast={showToast}
                        onReassign={handleReassign}
                    />

                    {/* ── Lead Filter Drawer ── */}
                    <LeadFilterDrawer
                        isOpen={isFilterDrawerOpen}
                        onClose={() => setIsFilterDrawerOpen(false)}
                        appliedFilters={appliedFilters}
                        onApply={handleDrawerApply}
                        lookups={{
                            ...lookups,
                            users: id && details ? [{ id: id, firstName: details.firstName, lastName: details.lastName, username: details.username }] : [] // Show only current counselor
                        }}
                    />
                </>
            )}
        </div>
    );
};

export default CounselorDetails;
