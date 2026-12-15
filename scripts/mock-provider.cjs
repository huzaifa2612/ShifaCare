// Preloaded ONLY in the disposable test process. No patient data leaves the process.
const original = globalThis.fetch;
globalThis.fetch = async (input, opts) => {
  const url = String(input);
  if (
    !url.includes("openrouter.ai/") &&
    !url.includes("generativelanguage.googleapis.com/")
  )
    return original(input, opts);
  const body = JSON.parse(opts.body);
  const { text } = JSON.parse(body.messages[1].content);
  const primary = url.includes("generativelanguage.googleapis.com/");
  if (process.env.QA_PROVIDER_LOG)
    require("node:fs").appendFileSync(
      process.env.QA_PROVIDER_LOG,
      primary ? "G" : "O",
    );
  if (
    body.response_format?.json_schema?.strict !== true ||
    body.response_format.json_schema.schema.additionalProperties !== false
  )
    throw Error("Missing strict response format");
  const move = {
    intent: "move",
    doctor: null,
    date: "Friday",
    time: "same",
    originalDate: "day after tomorrow",
    originalTime: null,
    option: null,
  };
  let value;
  if (text === "Provider primary" && primary) value = move;
  else if (text.startsWith("Failover ")) {
    if (!primary) value = move;
    else if (text === "Failover timeout")
      throw new DOMException("timeout", "TimeoutError");
    else if (text === "Failover malformed")
      return Response.json({ choices: [{ message: { content: "{" } }] });
    else if (text === "Failover envelope")
      return Response.json({ error: { code: 500 } });
    else if (text === "Failover date") value = { ...move, date: "not a date" };
    else
      return new Response("test error", { status: Number(text.split(" ")[1]) });
  } else if (text === "Provider backup")
    value = primary ? { ...move, patientId: "usama" } : move;
  else if (text === "Provider unauthorized")
    value = { ...move, intent: "confirm" };
  else if (text === "Provider invalid") value = { ...move, sql: "unexpected" };
  else return new Response("offline", { status: 503 });
  return Response.json({
    choices: [{ message: { content: JSON.stringify(value) } }],
  });
};
