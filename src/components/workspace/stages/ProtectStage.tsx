"use client";

import { useState } from "react";
import { CircleNotch, WarningCircle } from "@phosphor-icons/react";
import {
  MAX_REQUEST_CHARS,
  MIN_REQUEST_CHARS,
} from "@/lib/engine";
import { hashConfirmedScope } from "@/lib/snapshot-hash";
import { sfxConfirm } from "@/lib/sfx";
import { cn } from "@/lib/utils";
import { statusToneClass } from "../statusStyles";
import { useWorkspace } from "../WorkspaceStore";

export function ProtectStage() {
  const { state, dispatch, compare } = useWorkspace();
  const {
    result,
    protectBaseline,
    protectRevision,
    protectCompare,
    loading,
    error,
    snapshot,
  } = state;
  const [verifyMsg, setVerifyMsg] = useState<string | null>(null);
  const [signing, setSigning] = useState(false);

  const baseLen = protectBaseline.trim().length;
  const revLen = protectRevision.trim().length;
  const canCompare =
    baseLen >= MIN_REQUEST_CHARS &&
    revLen >= MIN_REQUEST_CHARS &&
    baseLen <= MAX_REQUEST_CHARS &&
    revLen <= MAX_REQUEST_CHARS;

  const signScope = async () => {
    if (!result) return;
    setSigning(true);
    setVerifyMsg(null);
    try {
      const hash = await hashConfirmedScope(result);
      const claimKeys = result.requirements
        .filter((r) => r.status === "confirmed")
        .map((r) => r.claim_key)
        .sort();
      dispatch({
        type: "SET_SNAPSHOT",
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
      setSigning(false);
    }
  };

  const verifyScope = async () => {
    if (!result || !snapshot) {
      setVerifyMsg("Analyse and sign a scope first.");
      return;
    }
    setSigning(true);
    try {
      const hash = await hashConfirmedScope(result);
      if (hash === snapshot.hash) {
        setVerifyMsg("Verified. Confirmed scope matches signature.");
      } else {
        setVerifyMsg(
          "Scope changed since signature. Confirmed ledger no longer matches.",
        );
      }
    } catch (err) {
      setVerifyMsg(err instanceof Error ? err.message : "Verify failed");
    } finally {
      setSigning(false);
    }
  };

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h2 className="text-base font-semibold tracking-tight">
          Protect the agreed scope
        </h2>
        <p className="text-sm text-muted">
          Sign the agreed scope after Brief. Compare future requests against the
          signed baseline to surface drift and impact.
        </p>
      </div>

      {!result && (
        <p className="border border-dashed border-line p-4 text-sm text-muted">
          Analyse a request first so baseline can be seeded from the original.
        </p>
      )}

      <div className="grid gap-4 lg:grid-cols-2">
        <label className="flex flex-col gap-2">
          <span className="text-sm font-medium">Baseline</span>
          <textarea
            value={protectBaseline}
            onChange={(e) =>
              dispatch({ type: "SET_PROTECT_BASELINE", value: e.target.value })
            }
            rows={10}
            className="w-full resize-y border border-line bg-surface p-3 text-sm leading-relaxed outline-none focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink"
          />
        </label>
        <label className="flex flex-col gap-2">
          <span className="text-sm font-medium">Revised</span>
          <textarea
            value={protectRevision}
            onChange={(e) =>
              dispatch({ type: "SET_PROTECT_REVISION", value: e.target.value })
            }
            rows={10}
            className="w-full resize-y border border-line bg-surface p-3 text-sm leading-relaxed outline-none focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink"
          />
        </label>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <button
          type="button"
          disabled={loading || !canCompare}
          onClick={() => void compare()}
          className="inline-flex min-h-11 items-center gap-2 bg-ink px-5 py-2.5 text-sm font-medium text-paper transition enabled:hover:opacity-90 disabled:opacity-40"
        >
          {loading ? (
            <>
              <CircleNotch size={18} className="animate-spin" />
              Comparing…
            </>
          ) : (
            <>Compare scope</>
          )}
        </button>
        {result && (
          <button
            type="button"
            className="min-h-11 border border-line px-4 text-sm text-muted"
            onClick={() =>
              dispatch({
                type: "SET_PROTECT_BASELINE",
                value: result.original_request,
              })
            }
          >
            Use analysed request as baseline
          </button>
        )}
      </div>

      {error && (
        <p role="alert" className="flex gap-2 border border-line p-3 text-sm">
          <WarningCircle size={18} className="shrink-0" />
          {error}
        </p>
      )}

      {protectCompare && (
        <div className="space-y-4 border border-line border-l-2 border-l-danger bg-surface p-4">
          <div className="flex flex-wrap gap-3 text-sm">
            <span>
              Readiness {protectCompare.report.readiness_before.score} →{" "}
              {protectCompare.report.readiness_after.score}
            </span>
            <span className="text-danger">
              +{protectCompare.report.summary.added} / −
              {protectCompare.report.summary.removed} / Δ
              {protectCompare.report.summary.changed} / !
              {protectCompare.report.summary.conflicted}
            </span>
          </div>
          {protectCompare.impact && (
            <div className="border-t border-line pt-3 text-sm">
              <p className="font-medium text-danger">
                Impact severity: {protectCompare.impact.severity}
              </p>
              <ul className="mt-2 list-inside list-disc text-muted">
                {protectCompare.impact.risk_flags.slice(0, 6).map((f) => (
                  <li key={f.code + f.message}>{f.message}</li>
                ))}
              </ul>
            </div>
          )}
          <ul className="max-h-64 space-y-2 overflow-y-auto text-sm">
            {protectCompare.report.items
              .filter((i) => i.kind !== "unchanged")
              .map((item) => (
                <li
                  key={`${item.kind}-${item.claim_key}`}
                  className="border-b border-line py-2 last:border-0"
                >
                  <span className="mr-2 text-[11px] uppercase tracking-[0.12em] text-danger">
                    {item.kind}
                  </span>
                  <span className="font-mono text-xs">{item.claim_key}</span>
                  <p className="text-muted">{item.note}</p>
                </li>
              ))}
          </ul>
        </div>
      )}

      {protectCompare && (
        <button
          type="button"
          className="min-h-11 self-start border border-line px-4 text-sm"
          onClick={() => {
            dispatch({
              type: "SET_RESULT",
              result: protectCompare.revised,
            });
            dispatch({
              type: "SET_REQUEST",
              request: protectCompare.revised.original_request,
            });
            dispatch({
              type: "SET_PROTECT_BASELINE",
              value: protectCompare.revised.original_request,
            });
            dispatch({
              type: "SET_TOAST",
              toast: "Adopted revised analysis as current scope.",
            });
          }}
        >
          Adopt revised analysis as current scope
        </button>
      )}

      <div className="space-y-3 border border-brand p-4">
        <p
          className={cn(
            statusToneClass("protect"),
            "text-sm font-medium",
          )}
        >
          Scope fingerprint
        </p>
        <p className="text-sm text-muted">
          Hash is SHA-256 of the Confirmed ledger only. It never uses
          free-edited brief prose.
        </p>
        {snapshot ? (
          <p
            className={cn(
              statusToneClass("protect"),
              "break-all font-mono text-xs",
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
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            disabled={!result || signing}
            onClick={() => void signScope()}
            className="inline-flex min-h-11 items-center gap-2 rounded-[2px] border border-brand bg-brand px-4 text-sm text-paper transition-colors enabled:hover:border-brand-hover enabled:hover:bg-brand-hover focus-visible:outline-brand disabled:opacity-40"
          >
            {signing ? <CircleNotch size={16} className="animate-spin" /> : null}
            Sign scope
          </button>
          <button
            type="button"
            disabled={!result || !snapshot || signing}
            onClick={() => void verifyScope()}
            className={cn(
              statusToneClass("protect"),
              "min-h-11 border border-brand px-4 text-sm focus-visible:outline-brand disabled:opacity-40",
            )}
          >
            Verify
          </button>
        </div>
        {verifyMsg && <p className="text-sm">{verifyMsg}</p>}
      </div>
    </div>
  );
}
