import { MoreHorizontal } from 'lucide-react';
import { useAccount } from '../cloud/account';
import type { ReportKind } from '../cloud/moderation';
import { useSocial } from '../cloud/socialStore';
import { t } from '../i18n';
import { haptic } from '../lib/haptics';
import { ask, confirmDialog, toast } from '../state/dialog';

const moderation = () => import('../cloud/moderation');

export interface ReportTarget {
  uid: string;
  nick: string;
  kind: ReportKind;
  /** Firestore path of the reported thing, so it can be found in the console */
  path?: string;
  /** a copy of the text, in case it gets deleted before anyone looks */
  text?: string;
}

export const isBlocked = (uid: string | undefined) => !!uid && useSocial.getState().blocked.includes(uid);
export const useIsBlocked = (uid: string | undefined) => useSocial((s) => !!uid && s.blocked.includes(uid));

/** Asks why, files the report, then offers to block. */
export async function reportFlow(target: ReportTarget) {
  const me = useAccount.getState().uid;
  if (!me) return;
  const { REPORT_REASONS } = await moderation();
  const reason = await ask({
    kind: 'sheet',
    title: t('Why are you reporting this?'),
    message: t('Your report is anonymous. We review every report within 24 hours.'),
    actions: [...REPORT_REASONS.map((r) => ({ label: t(r), value: r })), { label: t('Cancel'), value: 'cancel', style: 'cancel' as const }],
  });
  if (!reason || reason === 'cancel') return;
  try {
    await (await moderation()).report({ from: me, target: target.uid, kind: target.kind, reason, path: target.path, text: target.text });
    haptic('success');
  } catch {
    return toast(t('No internet connection'));
  }
  if (!isBlocked(target.uid) && (await confirmDialog(t('Thanks for reporting'), t('Do you also want to block @{nick}? They won’t be able to see your workouts or contact you.', { nick: target.nick }), t('Block'), true)))
    await setBlocked(target.uid, target.nick, true, false);
  else toast(t('Thanks — we’ll take a look.'));
}

/** Block / unblock, with a confirmation. Returns whether anything changed. */
export async function setBlocked(uid: string, nick: string, on: boolean, confirm = true) {
  const me = useAccount.getState().uid;
  if (!me) return false;
  if (confirm && on && !(await confirmDialog(t('Block @{nick}?', { nick }), t('They won’t be able to see your workouts or stories, follow you, message you or comment. They aren’t told you blocked them.'), t('Block'), true)))
    return false;
  try {
    const m = await moderation();
    await (on ? m.blockUser(me, uid) : m.unblockUser(me, uid));
  } catch {
    toast(t('No internet connection'));
    return false;
  }
  const a = useAccount.getState();
  if (on) useAccount.setState({ following: a.following.filter((x) => x !== uid) });
  // show the change right away, before the snapshot arrives
  useSocial.setState((s) => ({ blocked: on ? [...new Set([...s.blocked, uid])] : s.blocked.filter((x) => x !== uid) }));
  haptic(on ? 'success' : undefined);
  toast(on ? t('@{nick} is blocked', { nick }) : t('@{nick} is unblocked', { nick }));
  return true;
}

/** "⋯" button: report this, block / unblock its author. Hidden for your own things and when signed out. */
export function MoreButton({ target, className = 'press p-1.5 text-accent', size = 22, onOpen, onDone }: { target: ReportTarget; className?: string; size?: number; onOpen?: () => void; onDone?: () => void }) {
  const a = useAccount();
  const blocked = useIsBlocked(target.uid);
  if (a.status !== 'signedIn' || !a.uid || target.uid === a.uid) return null;
  const open = async () => {
    onOpen?.();
    const r = await ask({
      kind: 'sheet',
      actions: [
        { label: t('Report'), value: 'report', style: 'danger' },
        { label: blocked ? t('Unblock @{nick}', { nick: target.nick }) : t('Block @{nick}', { nick: target.nick }), value: 'block', style: blocked ? 'default' : 'danger' },
        { label: t('Cancel'), value: 'cancel', style: 'cancel' },
      ],
    });
    if (r === 'report') await reportFlow(target);
    else if (r === 'block') await setBlocked(target.uid, target.nick, !blocked);
    onDone?.();
  };
  return (
    <button onClick={() => void open()} className={className} aria-label={t('More')}>
      <MoreHorizontal size={size} />
    </button>
  );
}
