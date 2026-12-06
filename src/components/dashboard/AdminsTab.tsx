import { Search, UserCheck, UserMinus } from 'lucide-react';
import { useMemo, useState } from 'react';
import { BOOTSTRAPPED_OWNER_EMAIL, setUserAdminRole } from '../../lib/firebase/firestoreStore';
import { smartSearchScore } from '../../lib/store/smartSearch';
import { UserAccount, UserRole } from '../../types/store';
import { ShowNoticeFn } from './types';

interface AdminsTabProps {
  registeredUsers: UserAccount[];
  userRole: UserRole;
  saving: boolean;
  setSaving: (saving: boolean) => void;
  showNotice: ShowNoticeFn;
}

export function AdminsTab({
  registeredUsers,
  userRole,
  saving,
  setSaving,
  showNotice,
}: AdminsTabProps) {
  const [userSearch, setUserSearch] = useState('');

  const filteredUsers = useMemo(() => {
    const q = userSearch.trim();
    if (!q) return registeredUsers;
    return registeredUsers.filter((u) => smartSearchScore(q, [u.displayName, u.email]) > 0);
  }, [registeredUsers, userSearch]);

  const handleToggleUserAdmin = async (account: UserAccount, makeAdmin: boolean) => {
    if (userRole !== 'owner') return;
    if (account.email.toLowerCase() === BOOTSTRAPPED_OWNER_EMAIL.toLowerCase()) return;

    setSaving(true);
    try {
      await setUserAdminRole(account.uid, account.email, makeAdmin);
      showNotice(
        'success',
        makeAdmin
          ? `تمت ترقية "${account.displayName}" إلى صلاحية أدمن بنجاح.`
          : `تم إلغاء صلاحية الأدمن عن "${account.displayName}".`
      );
    } catch {
      showNotice('error', 'تعذر تحديث صلاحية الحساب. تأكد من صلاحيات المالك.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div className="space-y-1">
          <h2 className="font-display text-2xl font-bold text-ink">إدارة المشرفين (الأدمن)</h2>
          <p className="text-sm text-ink-muted">
            المالك فقط يملك صلاحية ترقية حسابات المستخدمين المسجلين إلى أدمن أو إلغاء صلاحياتهم.
          </p>
        </div>

        <div className="w-full md:w-72">
          <label htmlFor="admin-user-search" className="sr-only">
            بحث بالاسم أو البريد
          </label>
          <div className="relative">
            <Search
              className="w-4 h-4 text-ink-muted absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              id="admin-user-search"
              type="search"
              value={userSearch}
              onChange={(e) => setUserSearch(e.target.value)}
              placeholder="ابحث بالاسم أو البريد..."
              className="w-full pr-10 pl-4 py-2.5 rounded-lg border border-border bg-surface text-sm text-ink focus:outline-none focus:border-accent"
            />
          </div>
        </div>
      </div>

      {filteredUsers.length === 0 ? (
        <div className="bg-surface border border-border rounded-xl p-10 text-center space-y-2">
          <h3 className="font-display text-xl font-bold text-ink">لا يوجد مستخدمون مسجلون بعد</h3>
          <p className="text-sm text-ink-muted">
            عندما يقوم أي شخص بإنشاء حساب أو تسجيل الدخول عبر صفحة الدخول، سيظهر هنا لتتمكن من ترقيته إلى أدمن.
          </p>
        </div>
      ) : (
        <div className="bg-surface border border-border rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-right text-sm">
              <thead className="bg-surface-alt/70 border-b border-border text-xs text-ink-muted">
                <tr>
                  <th className="py-3.5 px-4 font-medium">الاسم</th>
                  <th className="py-3.5 px-4 font-medium">البريد الإلكتروني</th>
                  <th className="py-3.5 px-4 font-medium">الصلاحية الحالية</th>
                  <th className="py-3.5 px-4 font-medium">إجراء المالك</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {filteredUsers.map((account) => {
                  const isOwnerRow =
                    account.email.toLowerCase() === BOOTSTRAPPED_OWNER_EMAIL.toLowerCase();
                  const isAccountAdmin = account.role === 'admin' || isOwnerRow;

                  return (
                    <tr key={account.uid} className="hover:bg-surface-alt/40 transition-colors">
                      <td className="py-3.5 px-4 font-bold text-ink whitespace-nowrap">
                        {account.displayName}
                      </td>
                      <td dir="ltr" className="py-3.5 px-4 text-ink-muted text-right whitespace-nowrap">
                        {account.email}
                      </td>
                      <td className="py-3.5 px-4 whitespace-nowrap text-xs font-medium">
                        {isOwnerRow ? (
                          <span className="text-accent font-bold">المالك</span>
                        ) : isAccountAdmin ? (
                          <span className="text-whatsapp font-bold">أدمن</span>
                        ) : (
                          <span className="text-ink-muted">مستخدم</span>
                        )}
                      </td>
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        {isOwnerRow ? (
                          <span className="text-xs text-ink-muted">مالك المتجر الأساسي</span>
                        ) : isAccountAdmin ? (
                          <button
                            type="button"
                            disabled={saving}
                            onClick={() => handleToggleUserAdmin(account, false)}
                            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg border border-border text-xs font-medium text-danger hover:bg-danger/5 transition-colors disabled:opacity-50"
                          >
                            <UserMinus className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>إلغاء صلاحية الأدمن</span>
                          </button>
                        ) : (
                          <button
                            type="button"
                            disabled={saving}
                            onClick={() => handleToggleUserAdmin(account, true)}
                            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-accent text-accent-contrast text-xs font-medium hover:bg-accent-hover transition-colors disabled:opacity-50"
                          >
                            <UserCheck className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>تعيين كأدمن</span>
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
