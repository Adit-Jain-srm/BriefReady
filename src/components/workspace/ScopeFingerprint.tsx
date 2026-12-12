import { useState } from "react";
import { FeedbackButton } from "@/components/FeedbackButton";
import { Fingerprint, ShieldCheck } from "@phosphor-icons/react";
import { hashConfirmedScope } from "@/lib/snapshot-hash";
import { sfxConfirm } from "@/lib/sfx";
import { cn } from "@/lib/utils";
import { statusToneClass } from "./statusStyles";
import { useWorkspace } from "./WorkspaceStore";
import { isAnalysisStale } from "./workspace-state";

export function ScopeFingerprint() {
  const { state, dispatch } = useWorkspace();
  const { result, snapshot, protectCompare } = state;
  const stale = isAnalysisStale(state);
  const [verifyMsg, setVerifyMsg] = useState<string | null>(null);
  const [operation, setOperation] = useState<"sign" | "verify" | null>(null);
  const [verified, setVerified] = useState(false);

  const confirmedCount =
    result?.requirements.filter((r) => r.status === "confirmed").length ?? 0;
  const pendingAdopt = protectCompare != null;

  const signScope = async () => {
    if (!result) return;
    if (stale) {
      setVerifyMsg("Request changed — re-analyse before signing scope.");
      return;
    }
    if (pendingAdopt) {
      setVerifyMsg(
        "Adopt the revised analysis (or clear the compare) before signing — fingerprint must match the current ledger.",
      );
      return;
    }
    if (confirmedCount === 0) {
      setVerifyMsg("Nothing to sign — need at least one Confirmed claim.");
      return;
    }
    setOperation("sign");
    setVerified(false);
    setVerifyMsg(null);
    try {
      const hash = await hashConfirmedScope(result);
      const claimKeys = result.requirements
        .filter((r) => r.status === "confirmed")
        .map((r) => r.claim_key)
        .sort();
      dispatch({
        type: "SET_SNAPSHOT",
        source: result,
        snapshot: {
          hash,
          createdAt: new Date().toISOString(),
          claimKeys,
        },
      });
      sfxConfirm();
      setVerifyMsg("Scope signed from Confirmed ledger.");
    } catch (err) {
      setVerifyMsg(err instanceof Error ? err.message : "Sign failed");
    } finally {
      setOperation(null);
    }
  };

  const verifyScope = async () => {
    if (!result || !snapshot) {
      setVerifyMsg("Analyse and sign a scope first.");
      return;
    }
    setOperation("verify");
    setVerified(false);
    setVerifyMsg(null);
    try {
      const hash = await hashConfirmedScope(result);
      if (hash === snapshot.hash) {
        setVerified(true);
        setVerifyMsg("Verified. Confirmed scope matches signature.");
      } else {
        setVerifyMsg(
          "Scope changed since signature. Confirmed ledger no longer matches.",
        );
      }
    } catch (err) {
      setVerifyMsg(err instanceof Error ? err.message : "Verify failed");
    } finally {
      setOperation(null);
    }
  };

  return (
    <section className="space-y-3 border-t-2 border-brand bg-surface p-4">
      <h3 className="font-display text-2xl">Scope fingerprint</h3>
      <p className="text-sm text-muted">
        The fingerprint covers confirmed requirements only. Commercial terms and
        free-form brief text are outside its scope.
        {result && ` Commercial review · ${result.commercial.open} open.`}
      </p>
      {pendingAdopt && (
        <p role="status" className="text-sm text-brand">
          Adopt or dismiss the comparison below to enable signing.
        </p>
      )}
      {result && (
        <details className="text-xs text-muted">
          <summary className="cursor-pointer">
            Review confirmed requirements ({confirmedCount})
          </summary>
          <ul className="mt-2 max-h-28 space-y-1 overflow-y-auto font-mono">
            {result.requirements
              .filter((r) => r.status === "confirmed")
              .map((r) => (
                <li key={r.id}>
                  {r.title} · “{r.source_quote}”
                </li>
              ))}
          </ul>
        </details>
      )}
      <div className="flex flex-wrap gap-3">
        <FeedbackButton
          label="Sign scope"
          className="primary-action"
          icon={<Fingerprint size={19} />}
          disabled={
            !result || !!operation || stale || pendingAdopt || !confirmedCount
          }
          busy={operation === "sign"}
          success={snapshot ? "Signed" : undefined}
          onClick={() => void signScope()}
          title={
            !confirmedCount
              ? "Confirm at least one requirement first"
              : "Sign confirmed requirements"
          }
        />
        <FeedbackButton
          label="Verify"
          icon={<ShieldCheck size={19} />}
          disabled={!result || !snapshot || !!operation || stale}
          busy={operation === "verify"}
          success={verified && snapshot ? "Verified" : undefined}
          onClick={() => void verifyScope()}
          title={
            !snapshot
              ? "Sign the scope first"
              : "Check the scope against the fingerprint"
          }
        />
      </div>
      {snapshot ? (
        <p
          className={cn(
            statusToneClass("protect"),
            "fingerprint-receipt break-all font-mono text-xs",
          )}
        >
          {snapshot.hash}
          <span className="mt-1 block text-muted">
            {snapshot.createdAt} · {snapshot.claimKeys.length} claims
          </span>
        </p>
      ) : (
        <p className="text-sm text-muted">No signature yet.</p>
      )}
      {verifyMsg && (
        <p role="status" className="text-sm">
          {verifyMsg}
        </p>
      )}
    </section>
  );
}
