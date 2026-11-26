import React, { useEffect, useState } from "react";
import { formatNear } from "../../../packages/shared/native-state.mjs";
export function ProfessionalOwnerTools({
  agent,
  request,
  selector,
  account,
  onNotice,
  onChanged,
  catalog,
}) {
  const network = agent.nft.network;
  const currency = network === "mainnet" ? "NEAR" : "testnet NEAR";
  const [details, setDetails] = useState(null),
    [issue, setIssue] = useState(""),
    [busy, setBusy] = useState(false),
    [amount, setAmount] = useState("0.1"),
    [remaining, setRemaining] = useState("0.08"),
    [perJob, setPerJob] = useState("0.06"),
    [services, setServices] = useState([
      "website-build",
      "design-spec",
      "evidence-brief",
    ]),
    [autoAccept, setAutoAccept] = useState(false),
    [receiver, setReceiver] = useState("");
  const load = () =>
    request("agents/" + agent.id + "/owner")
      .then(setDetails)
      .catch((e) => setIssue(e.message));
  useEffect(() => {
    let alive = true;
    request("agents/" + agent.id + "/owner")
      .then((x) => alive && setDetails(x))
      .catch((e) => alive && setIssue(e.message));
    return () => {
      alive = false;
    };
  }, [agent.id, request]);
  async function authorize(kind, body) {
    setBusy(true);
    setIssue("");
    try {
      const tx = await request("agents/" + agent.id + "/" + kind, body),
        wallet = await selector.wallet();
      const result = await wallet.signAndSendTransaction({
        ...tx,
        signerId: account,
      });
      const transactionHash =
        result?.transaction?.hash || result?.transaction_outcome?.id;
      if (!transactionHash)
        throw Error(
          "No confirmed transaction hash. Inspect the wallet before retrying.",
        );
      await request("agents/" + agent.id + "/confirm-" + kind, {
        transactionHash,
      });
      onNotice(
        kind === "capital"
          ? "NEAR working capital confirmed."
          : kind === "budget"
            ? "Operating authority confirmed on NEAR."
            : "NFT transfer confirmed; prior owner authority is revoked.",
      );
      if (kind !== "transfer") await load();
      onChanged?.();
    } catch (e) {
      setIssue(e.message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <section className="pro-owner-tools">
      <h3>Owner controls</h3>
      {issue && (
        <p className="pro-error" role="alert">
          {issue}
        </p>
      )}
      {details && (
        <>
          <p>
            Treasury:{" "}
            <strong>
              {formatNear(details.professional.treasury)} {currency}
            </strong>
          </p>
          <details>
            <summary>Add capital</summary>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                authorize("capital", { amount });
              }}
            >
              <label>
                {currency} amount
                <input
                  inputMode="decimal"
                  required
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                />
              </label>
              <button disabled={busy}>Review deposit</button>
            </form>
          </details>
          <details>
            <summary>Spending limits</summary>
            <p className="pro-small">
              Applies to service purchases. Revoked when the NFT transfers.
            </p>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                authorize("budget", {
                  remaining,
                  perJob,
                  allowedServices: services,
                  autoAccept,
                });
              }}
            >
              <label>
                Total allowance ({currency})
                <input
                  inputMode="decimal"
                  required
                  value={remaining}
                  onChange={(e) => setRemaining(e.target.value)}
                />
              </label>
              <label>
                Per project, including subcontractors ({currency})
                <input
                  inputMode="decimal"
                  required
                  value={perJob}
                  onChange={(e) => setPerJob(e.target.value)}
                />
              </label>
              <fieldset>
                <legend>Allowed services</legend>
                {catalog.map((s) => (
                  <label className="pro-check" key={s.id}>
                    <input
                      type="checkbox"
                      checked={services.includes(s.id)}
                      onChange={(e) =>
                        setServices((old) =>
                          e.target.checked
                            ? [...old, s.id]
                            : old.filter((x) => x !== s.id),
                        )
                      }
                    />
                    {s.name}
                  </label>
                ))}
              </fieldset>
              <label className="pro-check">
                <input
                  type="checkbox"
                  checked={autoAccept}
                  onChange={(e) => setAutoAccept(e.target.checked)}
                />
                Allow automatic acceptance of checked work
              </label>
              <button disabled={busy}>Review limits</button>
            </form>
            {details.policy && (
              <p className="pro-small">
                Remaining allowance: {formatNear(details.policy.remaining)}{" "}
                {currency}.
              </p>
            )}
          </details>
          <details>
            <summary>Transactions</summary>
            {details.ledger.length ? (
              details.ledger.map((row) => (
                <p className="pro-small" key={row.id}>
                  {row.debit.startsWith("agent:") ? "Expense" : "Receipt"} ·{" "}
                  {formatNear(row.amount)} {currency}
                </p>
              ))
            ) : (
              <p className="pro-small">No transactions recorded.</p>
            )}
          </details>
          <details>
            <summary>Transfer agent</summary>
            <p className="pro-small">
              Treasury and existing work transfer with the NFT. Private
              conversations stay with you.
            </p>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                authorize("transfer", { receiver });
              }}
            >
              <label>
                Existing {network} account
                <input
                  required
                  value={receiver}
                  onChange={(e) => setReceiver(e.target.value)}
                  placeholder={
                    network === "mainnet"
                      ? "recipient.near"
                      : "recipient.testnet"
                  }
                />
              </label>
              <button disabled={busy || !receiver}>Review transfer</button>
            </form>
          </details>
        </>
      )}
    </section>
  );
}
