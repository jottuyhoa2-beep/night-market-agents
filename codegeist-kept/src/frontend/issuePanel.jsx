import React, { useEffect, useState, useCallback } from 'react';
import ForgeReconciler, {
  Box,
  Button,
  ButtonGroup,
  Em,
  EmptyState,
  Form,
  FormFooter,
  Inline,
  Label,
  Modal,
  ModalBody,
  ModalFooter,
  ModalHeader,
  ModalTitle,
  ModalTransition,
  SectionMessage,
  Spinner,
  Stack,
  Text,
  Textfield,
  User,
  xcss,
} from '@forge/react';
import { invoke, events } from '@forge/bridge';
import { StatusLozenge, relative, shortDate, isActive, Row } from './common';

const card = xcss({
  padding: 'space.150',
  borderRadius: 'border.radius.200',
  borderColor: 'color.border',
  borderStyle: 'solid',
  borderWidth: 'border.width',
});

const lateCard = xcss({
  padding: 'space.150',
  borderRadius: 'border.radius.200',
  borderColor: 'color.border.danger',
  borderStyle: 'solid',
  borderWidth: 'border.width.outline',
  backgroundColor: 'color.background.danger.subtle',
});

const PromiseCard = ({ p, me, onChanged }) => {
  const [moving, setMoving] = useState(false);
  const [when, setWhen] = useState('');
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const mine = p.ownerId === me || p.authorId === me;
  const last = p.history?.[p.history.length - 1];

  const run = async (fn) => {
    setBusy(true);
    setError(null);
    try {
      await fn();
      onChanged();
    } catch (e) {
      setError(e.message || String(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Box xcss={p.status === 'late' ? lateCard : card}>
      <Stack space="space.100">
        <Inline spread="space-between" alignBlock="center">
          <User accountId={p.ownerId} />
          <Row>
            <StatusLozenge status={p.status} />
            <Text size="small" color="color.text.subtle">
              {shortDate(p.dueAt, p.tz)}
              {isActive(p) ? ` · ${relative(p.dueAt)}` : ''}
            </Text>
          </Row>
        </Inline>
        <Text>
          <Em>“{p.sentence}”</Em>
        </Text>
        {p.hedged && isActive(p) ? (
          <Text size="small" color="color.text.warning">Soft promise ("probably", "try to"…). Worth confirming the date.</Text>
        ) : null}
        {last ? (
          <Text size="small" color="color.text.subtlest">
            {last.note}
          </Text>
        ) : null}
        {error ? <SectionMessage appearance="error"><Text>{error}</Text></SectionMessage> : null}
        {mine && isActive(p) ? (
          <ButtonGroup>
            <Button appearance="primary" spacing="compact" isDisabled={busy} onClick={() => run(() => invoke('setStatus', { id: p.id, status: 'kept' }))}>
              Kept it
            </Button>
            <Button spacing="compact" isDisabled={busy} onClick={() => setMoving(true)}>
              Move date
            </Button>
            <Button appearance="subtle" spacing="compact" isDisabled={busy} onClick={() => run(() => invoke('setStatus', { id: p.id, status: 'released', note: 'No longer needed' }))}>
              Release
            </Button>
          </ButtonGroup>
        ) : null}
      </Stack>
      <ModalTransition>
        {moving && (
          <Modal onClose={() => setMoving(false)}>
            <Form
              onSubmit={() =>
                run(async () => {
                  await invoke('renegotiate', { id: p.id, when, reason });
                  setMoving(false);
                })
              }
            >
              <ModalHeader>
                <ModalTitle>Move this promise</ModalTitle>
              </ModalHeader>
              <ModalBody>
                <Stack space="space.150">
                  <Text>
                    Renegotiating <Em>before</Em> the date still counts as reliable. The team gets a short note on the issue.
                  </Text>
                  {/* Uncontrolled on purpose: a controlled Textfield drops keystrokes when typing fast across the UI Kit bridge. */}
                  <Label labelFor="when">New date</Label>
                  <Textfield id="when" name="when" placeholder="next Tuesday, Dec 18, 2026-12-18" onChange={(e) => setWhen(e.target.value)} />
                  <Label labelFor="reason">Reason (optional)</Label>
                  <Textfield id="reason" name="reason" placeholder="Waiting on design review" onChange={(e) => setReason(e.target.value)} />
                  {error ? <SectionMessage appearance="error"><Text>{error}</Text></SectionMessage> : null}
                </Stack>
              </ModalBody>
              <ModalFooter>
                <Button appearance="subtle" onClick={() => setMoving(false)}>
                  Cancel
                </Button>
                <Button appearance="primary" type="submit" isDisabled={busy || !when.trim()}>
                  Move date
                </Button>
              </ModalFooter>
            </Form>
          </Modal>
        )}
      </ModalTransition>
    </Box>
  );
};

const App = () => {
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);
  const [scanning, setScanning] = useState(false);

  const load = useCallback(() => {
    invoke('issuePromises')
      .then((d) => {
        setData(d);
        setError(null);
      })
      .catch((e) => setError(e.message || String(e)));
  }, []);

  useEffect(() => {
    load();
    // New comments are processed by a trigger a moment after they are saved.
    let sub;
    const timers = [];
    events
      .on('JIRA_ISSUE_CHANGED', () => {
        timers.push(setTimeout(load, 3000), setTimeout(load, 8000));
      })
      .then((s) => (sub = s))
      .catch(() => {});
    return () => {
      timers.forEach(clearTimeout);
      sub?.unsubscribe?.();
    };
  }, [load]);

  const scan = async () => {
    setScanning(true);
    try {
      await invoke('scanIssue');
      load();
    } finally {
      setScanning(false);
    }
  };

  if (error) return <SectionMessage appearance="error"><Text>{error}</Text></SectionMessage>;
  if (!data) return <Spinner label="Loading promises" />;

  const active = data.promises.filter(isActive);
  const settled = data.promises.filter((p) => !isActive(p));
  const late = active.filter((p) => p.status === 'late').length;

  return (
    <Stack space="space.150">
      {data.promises.length === 0 ? (
        <EmptyState
          header="No promises on this issue yet"
          description={'When someone comments "I\'ll fix this by Friday" or "ETA tomorrow EOD", Kept picks it up and tracks it here.'}
          primaryAction={
            <Button onClick={scan} isDisabled={scanning}>
              {scanning ? 'Scanning…' : 'Scan existing comments'}
            </Button>
          }
        />
      ) : (
        <>
          <Inline spread="space-between" alignBlock="center">
            <Text weight="medium">
              {active.length} active{late ? ` · ${late} late` : ''} · {settled.length} settled
            </Text>
            <Button appearance="subtle" spacing="compact" onClick={scan} isDisabled={scanning}>
              {scanning ? 'Scanning…' : 'Rescan'}
            </Button>
          </Inline>
          {active.map((p) => (
            <PromiseCard key={p.id} p={p} me={data.me} onChanged={load} />
          ))}
          {settled.map((p) => (
            <PromiseCard key={p.id} p={p} me={data.me} onChanged={load} />
          ))}
        </>
      )}
    </Stack>
  );
};

ForgeReconciler.render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
