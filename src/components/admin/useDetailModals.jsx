// src/components/admin/useDetailModals.jsx
// Lets a page open request and person detail modals that can open each other
// (a request's user → their profile → one of their other requests …). Each
// open pushes onto a stack; closing pops back to the one underneath.

import { useState } from 'react';
import RequestDetailModal from './RequestDetailModal';
import PersonDetailModal from './PersonDetailModal';

export default function useDetailModals() {
  const [stack, setStack] = useState([]);
  const push = (item) => setStack(s => [...s, item]);
  const pop = () => setStack(s => s.slice(0, -1));

  const openRequest = (id) => push({ type: 'request', id });
  const openPerson = (kind, id) => push({ type: 'person', kind, id });

  const modals = stack.map((m, i) => (
    m.type === 'request' ? (
      <RequestDetailModal key={`${i}-${m.id}`} requestId={m.id} onClose={pop} onOpenPerson={openPerson} />
    ) : (
      <PersonDetailModal key={`${i}-${m.id}`} kind={m.kind} id={m.id} onClose={pop} onOpenRequest={openRequest} />
    )
  ));

  return { openRequest, openPerson, modals };
}
