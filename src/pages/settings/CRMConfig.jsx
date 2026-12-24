import { useEffect, useState } from 'react';
import { useAppContext } from '../../AppContext';
import { usePermissions } from '../../PermissionContext';
import CustomButton from '../../component/reusable/CustomButton';
import CustomInput from '../../component/reusable/CustomInput';
import { getCrmConfig, updateCrmConfig } from '../../Services/settings/crmConfigService';

const formatUpdatedTimestamp = (value) => {
  if (!value) return null;
  try {
    const parsed = new Date(value);
    if (Number.isNaN(parsed.getTime())) return value;
    return parsed.toLocaleString('en-IN', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      hour12: true,
    });
  } catch {
    return value;
  }
};

const CRMConfig = () => {
  const { showToast } = useAppContext();
  const { hasPermission } = usePermissions();

  const userRole = (localStorage.getItem('userRole') || '').toUpperCase();
  const canManageConfig =
    hasPermission('SETTINGS_PROJECT_CONFIGURATION') ||
    userRole === 'ADMIN' ||
    userRole === 'SUPER_ADMIN';

  const [switchingDays, setSwitchingDays] = useState('');
  const [defaultSwitchingDays, setDefaultSwitchingDays] = useState(15);
  const [registrationFormUrl, setRegistrationFormUrl] = useState('');
  const [lastUpdatedMeta, setLastUpdatedMeta] = useState({ updatedAt: null, updatedBy: null });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [validationError, setValidationError] = useState('');
  const [urlValidationError, setUrlValidationError] = useState('');

  useEffect(() => {
    let active = true;

    const loadConfig = async () => {
      if (!canManageConfig) {
        setLoading(false);
        return;
      }
      setLoading(true);
      try {
        const config = await getCrmConfig();
        if (!active || !config) return;
        const serverDays = config.leadAutoSwitchingDays;
        setSwitchingDays(
          serverDays !== undefined && serverDays !== null ? String(serverDays) : ''
        );
        setRegistrationFormUrl(config.registrationFormUrl || '');
        if (config.defaultLeadAutoSwitchingDays) {
          setDefaultSwitchingDays(config.defaultLeadAutoSwitchingDays);
        }
        setLastUpdatedMeta({
          updatedAt: config.updatedAt || null,
          updatedBy: config.updatedBy || null,
        });
      } catch (err) {
        if (!active) return;
        showToast(err?.message || 'Failed to load CRM configuration.', 'error');
      } finally {
        if (active) setLoading(false);
      }
    };

    loadConfig();
    return () => {
      active = false;
    };
  }, [canManageConfig, showToast]);

  const validateSwitchingDays = (rawValue) => {
    const trimmed = String(rawValue ?? '').trim();
    if (!trimmed) {
      return 'Lead switching period is required.';
    }
    if (!/^\d+$/.test(trimmed)) {
      return 'Lead switching period must be a whole number of days.';
    }
    const numeric = Number.parseInt(trimmed, 10);
    if (numeric < 1 || numeric > 3650) {
      return 'Lead switching period must be between 1 and 3650 days.';
    }
    return '';
  };

  const validateRegistrationUrl = (rawValue) => {
    const trimmed = String(rawValue ?? '').trim();
    if (!trimmed) return '';
    try {
      const parsed = new URL(trimmed);
      if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
        return 'Registration form URL must begin with http:// or https://.';
      }
      return '';
    } catch {
      return 'Please enter a valid registration form URL (e.g. https://university.edu/register).';
    }
  };

  const handleDaysChange = (e) => {
    const val = e.target.value;
    setSwitchingDays(val);
    if (validationError) {
      setValidationError(validateSwitchingDays(val));
    }
  };

  const handleRegistrationUrlChange = (e) => {
    const val = e.target.value;
    setRegistrationFormUrl(val);
    if (urlValidationError) {
      setUrlValidationError(validateRegistrationUrl(val));
    }
  };

  const handleSave = async (e) => {
    e?.preventDefault?.();
    if (!canManageConfig || saving) return;

    const error = validateSwitchingDays(switchingDays);
    const urlError = validateRegistrationUrl(registrationFormUrl);
    if (error || urlError) {
      setValidationError(error);
      setUrlValidationError(urlError);
      showToast(error || urlError, 'error');
      return;
    }

    setValidationError('');
    setUrlValidationError('');
    setSaving(true);
    try {
      const parsedDays = Number.parseInt(String(switchingDays).trim(), 10);
      const updated = await updateCrmConfig({
        leadAutoSwitchingDays: parsedDays,
        registrationFormUrl: String(registrationFormUrl ?? '').trim(),
      });
      setSwitchingDays(String(updated?.leadAutoSwitchingDays ?? parsedDays));
      setRegistrationFormUrl(updated?.registrationFormUrl ?? '');
      setLastUpdatedMeta({
        updatedAt: updated?.updatedAt || null,
        updatedBy: updated?.updatedBy || null,
      });
      showToast('CRM configuration saved successfully.', 'success');
    } catch (err) {
      showToast(err?.message || 'Failed to save CRM configuration.', 'error');
    } finally {
      setSaving(false);
    }
  };

  if (!canManageConfig) {
    return (
      <div className="bg-white border border-gray-200 rounded-xl p-5 shadow-sm">
        <h2 className="text-sm font-semibold text-gray-800 mb-2">CRM Configuration</h2>
        <p className="text-xs text-gray-500">
          You do not have permission to view or update CRM project configuration settings.
        </p>
      </div>
    );
  }

  return (
    <div className="bg-white border border-gray-200 rounded-xl p-5 shadow-sm animate-fadeIn">
      <div className="flex items-start justify-between gap-4 mb-4">
        <div>
          <h2 className="text-sm font-semibold text-gray-800">CRM Configuration</h2>
          <p className="text-xs text-gray-500 mt-0.5">
            Configure dynamic CRM lead routing and duplicate follow-up switching rules. Updates apply immediately without restarting the server.
          </p>
        </div>
        {lastUpdatedMeta.updatedAt && (
          <span className="text-[11px] text-gray-500 whitespace-nowrap">
            Last updated {formatUpdatedTimestamp(lastUpdatedMeta.updatedAt)}
            {lastUpdatedMeta.updatedBy ? ` by ${lastUpdatedMeta.updatedBy}` : ''}
          </span>
        )}
      </div>

      {loading ? (
        <div className="py-8 text-xs text-gray-500">Loading CRM configuration...</div>
      ) : (
        <form onSubmit={handleSave} className="flex flex-col gap-4 max-w-xl">
          <div className="border border-gray-100 rounded-lg p-4 bg-gray-50/50 flex flex-col gap-3">
            <div>
              <h3 className="text-xs font-semibold text-gray-700 uppercase tracking-wide">
                Duplicate Lead Follow-up Auto-Switching
              </h3>
              <p className="text-xs text-gray-500 mt-1">
                When a non-admin user enters a duplicate lead matching an existing lead in a follow-up status, it will automatically switch to the creator if the current follow-up or last connected timestamp is older than the configured period (default: {defaultSwitchingDays} days). Admin and Super Admin users never trigger automatic switching.
              </p>
            </div>

            <CustomInput
              label="Lead Switching Period (Days)"
              type="number"
              min={1}
              max={3650}
              step={1}
              value={switchingDays}
              onChange={handleDaysChange}
              placeholder={`Enter switching days (default ${defaultSwitchingDays})`}
              error={validationError}
            />
          </div>

          <div className="border border-gray-100 rounded-lg p-4 bg-gray-50/50 flex flex-col gap-3">
            <div>
              <h3 className="text-xs font-semibold text-gray-700 uppercase tracking-wide">
                Student Registration Form Link (WhatsApp Messaging)
              </h3>
              <p className="text-xs text-gray-500 mt-1">
                Dynamic URL injected wherever a Course WhatsApp message uses {'{{registrationFormLink}}'}. If left empty, registration form WhatsApp messages will display a configuration warning instead of sending a blank or hardcoded URL.
              </p>
            </div>

            <CustomInput
              label="Registration Form URL"
              type="url"
              value={registrationFormUrl}
              onChange={handleRegistrationUrlChange}
              placeholder="https://example.edu/student-registration"
              error={urlValidationError}
            />
          </div>

          <div className="flex items-center gap-3">
            <CustomButton
              type="submit"
              variant="primary"
              disabled={saving}
              className="mt-1"
            >
              {saving ? 'Saving...' : 'Save Configuration'}
            </CustomButton>
          </div>
        </form>
      )}
    </div>
  );
};

export default CRMConfig;
