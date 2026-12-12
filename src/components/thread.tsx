import { useState } from 'react';
import { useKV, useStore } from '../store';
import { useT } from '../i18n';
import { fmtDateTime, userById } from '../logic';
import { threadKey, type Msg } from '../analytics';
import { Empty } from './ui';
import { toast } from '../toast';

/** Learner ⇄ instructor comment thread (one per learner). */
export function Thread({ learnerId, compact }: { learnerId: string; compact?: boolean }) {
  const { state: s, actions } = useStore();
  const { L, tt, lang } = useT();
  const me = s.sessionUserId;
  const [msgs, setMsgs] = useKV<Msg[]>(threadKey(learnerId), seedThread(learnerId, s.instructorOf[learnerId]));
  const [text, setText] = useState('');
  const send = () => {
    const now = new Date().toISOString();
    setMsgs([...msgs, { by: me, at: now, text: text.trim() }]);
    const to = me === learnerId ? s.instructorOf[learnerId] : learnerId;
    if (to) actions.notifyUser(to, { ja: `${L(userById(s, me)?.name)}さんからコメントが届きました`, en: `New comment from ${userById(s, me)?.name.en}` }, me === learnerId ? `#/learner/${learnerId}` : '#/home');
    setText('');
    toast({ ja: 'コメントを送りました', en: 'Comment sent' });
  };
  const shown = compact ? msgs.slice(-3) : msgs;
  return (
    <div className="thread">
      {shown.length ? <ul className="msgs">{shown.map((m, i) => (
        <li key={i} className={m.by === me ? 'me' : ''}>
          <span className="m-by">{L(userById(s, m.by)?.name)} <span className="muted tiny">{fmtDateTime(m.at, lang)}</span></span>
          <span className="m-text">{m.text}</span>
        </li>
      ))}</ul> : <Empty>{tt('まだやりとりはありません。', 'No messages yet.')}</Empty>}
      <div className="row gap">
        <input className="grow" value={text} onChange={e => setText(e.target.value)} onKeyDown={e => { if (e.key === 'Enter' && text.trim()) send(); }}
          placeholder={me === learnerId ? tt('講師へのコメント・相談', 'Comment or ask your instructor') : tt('受講生へのコメント', 'Comment to the learner')} aria-label={tt('コメント', 'Comment')} />
        <button disabled={!text.trim()} onClick={send}>{tt('送る', 'Send')}</button>
      </div>
    </div>
  );
}

export function seedThread(learnerId: string, instructorId?: string): Msg[] {
  if (learnerId !== 'L001' || !instructorId) return [];
  return [
    { by: instructorId, at: '2027-01-28T18:10:00', text: '疎通確認の演習、ping の結果の読み方で止まっていませんか？ 動画 03:25 あたりをもう一度見てみてください。' },
    { by: 'L001', at: '2027-01-29T08:45:00', text: 'ありがとうございます。-c の意味が分からず止まっていました。今日中に進めます。' },
  ];
}
