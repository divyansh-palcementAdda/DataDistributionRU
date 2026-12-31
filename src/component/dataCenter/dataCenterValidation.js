/**
 * Shared dynamic Data Center stage validation helpers.
 * Derives required fields from backend stageFieldConfigs while enforcing
 * structural invariants and State/City synchronization.
 */

const CORE_STAGE_INVARIANT_FIELDS = {
  COLLECTED: [
    { fieldKey: 'studentPhone', fieldLabel: 'Student Phone Number' },
    { fieldKey: 'collectionSource', fieldLabel: 'Source' },
  ],
  VALIDATION: [
    { fieldKey: 'fullName', fieldLabel: 'Student Name' },
    { fieldKey: 'studentPhone', fieldLabel: 'Student Phone Number' },
    { fieldKey: 'state', fieldLabel: 'State' },
    { fieldKey: 'city', fieldLabel: 'City' },
    { fieldKey: 'board', fieldLabel: 'Board' },
    { fieldKey: 'stream', fieldLabel: 'Stream' },
  ],
  COMMUNITY: [],
};

const PLACEHOLDER_VALUES = new Set(['--', '-', 'n/a', 'na', 'null', 'undefined', 'select']);

const isMeaningfulText = (val) => {
  if (val === null || val === undefined) return false;
  const trimmed = String(val).trim();
  if (!trimmed) return false;
  if (PLACEHOLDER_VALUES.has(trimmed.toLowerCase())) return false;
  if (trimmed.startsWith('-- Select')) return false;
  return true;
};

const isValidPhoneDigits = (val) => {
  if (!isMeaningfulText(val)) return false;
  const digits = String(val).replace(/[^0-9]/g, '');
  return digits.length >= 10;
};

export const resolveStageMandatoryConfigs = (accessSummary, stage = 'VALIDATION') => {
  const configured = (accessSummary?.stageFieldConfigs || [])
    .filter((cfg) => cfg?.stage === stage && cfg.mandatoryForCompletion)
    .sort((a, b) => (a.displayOrder ?? 0) - (b.displayOrder ?? 0));

  const merged = new Map();
  configured.forEach((cfg) => {
    if (cfg?.fieldKey) {
      merged.set(cfg.fieldKey, {
        fieldKey: cfg.fieldKey,
        fieldLabel: cfg.fieldLabel || cfg.fieldKey,
      });
    }
  });

  (CORE_STAGE_INVARIANT_FIELDS[stage] || []).forEach((inv) => {
    if (!merged.has(inv.fieldKey)) {
      const fromAll = (accessSummary?.stageFieldConfigs || []).find(
        (cfg) => cfg?.stage === stage && cfg.fieldKey === inv.fieldKey
      );
      merged.set(inv.fieldKey, {
        fieldKey: inv.fieldKey,
        fieldLabel: fromAll?.fieldLabel || inv.fieldLabel,
      });
    }
  });

  return Array.from(merged.values());
};

const isMasterIdValid = (objOrId) => {
  if (!objOrId) return false;
  if (typeof objOrId === 'object') return Boolean(objOrId.id);
  return isMeaningfulText(objOrId);
};

export const evaluateStageReadiness = ({
  record = null,
  form = null,
  accessSummary = null,
  stage = 'VALIDATION',
  validCitiesForState = null,
}) => {
  const src = form || record;
  if (!src) {
    return { missingFields: [], missingKeys: [], isValid: false };
  }

  const isForm = Boolean(form);
  const mandatoryConfigs = resolveStageMandatoryConfigs(accessSummary, stage);

  const stateVal = src.state;
  const cityVal = src.city;

  const missingFields = [];

  for (const cfg of mandatoryConfigs) {
    const key = cfg.fieldKey;
    const label = cfg.fieldLabel;
    let ok = true;
    let reason = `${label} is required`;

    switch (key) {
      case 'fullName':
        ok = isMeaningfulText(src.fullName);
        break;
      case 'studentPhone':
        ok = isValidPhoneDigits(src.studentPhone) && (isForm || !record?.normalizedPhone || isValidPhoneDigits(record.normalizedPhone));
        if (!ok) reason = 'Valid 10-digit Student Phone Number is required';
        break;
      case 'parentGuardianPhone':
        ok = isValidPhoneDigits(src.parentGuardianPhone);
        break;
      case 'alternatePhoneNumber':
        ok = isValidPhoneDigits(src.alternatePhoneNumber);
        break;
      case 'email':
        ok = isMeaningfulText(src.email) && String(src.email).includes('@');
        break;
      case 'state':
        ok = isMeaningfulText(stateVal);
        break;
      case 'city':
        if (!isMeaningfulText(cityVal)) {
          ok = false;
        } else if (!isMeaningfulText(stateVal)) {
          ok = false;
          reason = 'City requires a valid State selection';
        } else if (Array.isArray(validCitiesForState) && validCitiesForState.length > 0) {
          const cityNorm = String(cityVal).trim().toLowerCase();
          const matchesState = validCitiesForState.some((c) => {
            const cLabel = typeof c === 'string' ? c : (c?.name || c?.code || '');
            return String(cLabel).trim().toLowerCase() === cityNorm;
          });
          if (!matchesState) {
            ok = false;
            reason = `City "${String(cityVal).trim()}" does not belong to State "${String(stateVal).trim()}"`;
          }
        }
        break;
      case 'country':
        ok = isMeaningfulText(src.country);
        break;
      case 'address':
        ok = isMeaningfulText(src.address);
        break;
      case 'preferredLocation':
        ok = isMeaningfulText(src.preferredStudyState) && isMeaningfulText(src.preferredStudyCity);
        break;
      case 'personalDetails':
        ok = Boolean(src.dateOfBirth) || isMeaningfulText(src.gender) || isMeaningfulText(src.studentCategory);
        break;
      case 'grade':
        ok = isForm ? isMasterIdValid(src.gradeId) : isMasterIdValid(src.grade);
        break;
      case 'board':
        ok = isForm ? isMasterIdValid(src.boardId) : isMasterIdValid(src.board);
        break;
      case 'stream':
        ok = isForm ? isMasterIdValid(src.streamId) : isMasterIdValid(src.stream);
        break;
      case 'courseType':
        ok = isForm ? isMasterIdValid(src.courseTypeId) : isMasterIdValid(src.courseType);
        break;
      case 'course':
        ok = isForm ? isMasterIdValid(src.courseId) : isMasterIdValid(src.course);
        break;
      case 'interestedCourses':
        ok = isForm
          ? Array.isArray(src.interestedCourseIds) && src.interestedCourseIds.length > 0
          : Array.isArray(src.interestedCourses) && src.interestedCourses.length > 0;
        break;
      case 'program':
        ok = isForm
          ? isMasterIdValid(src.programId) || (Array.isArray(src.programIds) && src.programIds.length > 0)
          : isMasterIdValid(src.program) || (Array.isArray(src.programs) && src.programs.length > 0);
        break;
      case 'specialization':
        ok = isMeaningfulText(src.specialization);
        break;
      case 'school':
        ok = isMeaningfulText(src.school);
        break;
      case 'academicDetails':
        ok =
          isMeaningfulText(src.academicSession) ||
          isMeaningfulText(src.academicYear) ||
          Boolean(src.passingYear) ||
          isMeaningfulText(src.studentCategory);
        break;
      case 'collectionSource':
        ok = isForm
          ? isMeaningfulText(src.sourceId) || isMeaningfulText(src.collectionSource)
          : isMasterIdValid(src.source) || isMeaningfulText(src.collectionSource);
        break;
      case 'validationRemarks':
        ok = isMeaningfulText(src.validationRemarks);
        break;
      case 'communityRemarks':
        ok = isMeaningfulText(src.communityRemarks);
        break;
      case 'followUp':
        ok = Boolean(src.nextFollowUpDate) || Boolean(src.lastContactedAt);
        break;
      default:
        ok = true;
    }

    if (!ok) {
      missingFields.push({ key, label, reason });
    }
  }

  return {
    missingFields,
    missingKeys: missingFields.map((f) => f.key),
    isValid: missingFields.length === 0,
  };
};
