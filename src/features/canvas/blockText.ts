// Names, one-line descriptions and output labels of the blocks.

import type { TKey, Translator } from "../../i18n";
import type { Condition, GraphNode, NodeType, Port, Step } from "../../types/scenario";
import { commandSummary, conditionSummary, stepSummary } from "../editor/summary";
import type { Role } from "./graph";

const TYPE_KEYS: Record<NodeType, TKey> = {
  start: "canvas.types.start",
  click: "steps.types.click",
  clickImage: "steps.types.clickImage",
  move: "steps.types.move",
  drag: "steps.types.drag",
  scroll: "steps.types.scroll",
  key: "steps.types.key",
  text: "steps.types.text",
  pause: "steps.types.pause",
  stop: "steps.types.stop",
  wait: "steps.types.wait",
  branch: "canvas.types.branch",
  counter: "canvas.types.counter",
  while: "canvas.types.while",
  focus: "canvas.types.focus",
  call: "canvas.types.call",
  intercept: "canvas.types.intercept",
  command: "steps.types.command",
};

export const ROLE_KEYS: Record<Role, TKey> = {
  entry: "canvas.roles.entry",
  action: "canvas.roles.action",
  check: "canvas.roles.check",
  control: "canvas.roles.control",
};

const PORT_KEYS: Record<Port, TKey> = {
  next: "canvas.ports.next",
  timeout: "canvas.ports.timeout",
  yes: "canvas.ports.yes",
  no: "canvas.ports.no",
  body: "canvas.ports.body",
  done: "canvas.ports.done",
  error: "canvas.ports.error",
};

/** Colour of an output and of the link that leaves it. */
export type PortTone = "good" | "bad" | "plain";

export function typeName(type: NodeType, { t }: Translator): string {
  return t(TYPE_KEYS[type]);
}

/** The title of a block: the user's own name, or the name of its type. */
export function blockTitle(node: GraphNode, translator: Translator): string {
  const own = node.title?.trim();
  return own ? own : typeName(node.type, translator);
}

/** The "next" output of a wait is the one a met condition takes, so it reads "found";
 *  the one of a command is taken when the command went well, so it reads "done". */
export function portLabel(type: NodeType, port: Port, { t }: Translator): string {
  if (port === "next" && (type === "wait" || type === "clickImage")) {
    return t("canvas.ports.found");
  }
  if (port === "next" && type === "command") {
    return t("canvas.ports.done");
  }
  return t(PORT_KEYS[port]);
}

export function portTone(type: NodeType, port: Port): PortTone {
  switch (port) {
    case "yes":
    case "body":
      return "good";
    case "no":
    case "timeout":
    case "error":
      return "bad";
    case "next":
      return type === "wait" || type === "clickImage" || type === "command" ? "good" : "plain";
    case "done":
      return "plain";
    default: {
      const unreachable: never = port;
      throw new Error(`Unknown output: ${String(unreachable)}`);
    }
  }
}

/** One line under the title: what the block does. `scenarioNames` name the scenarios a block may run. */
export function blockSummary(node: GraphNode, translator: Translator, scenarioNames: ReadonlyMap<string, string>): string {
  const { t } = translator;
  switch (node.type) {
    case "start":
      return t("canvas.summary.start");
    case "click":
    case "clickImage":
    case "move":
    case "drag":
    case "scroll":
    case "key":
    case "text":
    case "pause":
    case "stop": {
      const step: Step = node;
      return stepSummary(step, translator);
    }
    case "wait":
      return stepSummary({ ...node, type: "wait", onTimeout: "stop" }, translator);
    case "branch":
      return t("canvas.summary.branch", { condition: conditionSummary(node.condition, translator) });
    case "counter":
      return t("canvas.summary.counter", { times: node.times });
    case "while":
      return t(node.until ? "canvas.summary.whileUntil" : "canvas.summary.while", {
        condition: conditionSummary(node.condition, translator),
      });
    case "focus": {
      const title = node.target.title.trim();
      const process = node.target.process.trim();
      const name = title !== "" ? title : process;
      return name === "" ? t("canvas.summary.focusEmpty") : t("canvas.summary.focus", { name });
    }
    case "call": {
      if (node.scenarioId === "") {
        return t("canvas.summary.callNone");
      }
      const name = scenarioNames.get(node.scenarioId);
      return name === undefined ? t("canvas.summary.callGone") : t("canvas.summary.call", { name });
    }
    case "intercept":
      return t("canvas.summary.intercept", { condition: conditionSummary(node.condition, translator) });
    case "command":
      return commandSummary(node.command, translator);
    default: {
      const unreachable: never = node;
      throw new Error(`Unknown block: ${String(unreachable)}`);
    }
  }
}

function templateOf(condition: Condition): string | null {
  if (condition.kind === "imageFound" || condition.kind === "imageGone") {
    return condition.template === "" ? null : condition.template;
  }
  if (condition.kind === "all" || condition.kind === "any") {
    for (const item of condition.items) {
      const found = templateOf(item);
      if (found !== null) {
        return found;
      }
    }
  }
  return null;
}

/** File name of the template image a block looks for, if it has one. */
export function blockTemplate(node: GraphNode): string | null {
  if (node.type === "clickImage") {
    return node.template === "" ? null : node.template;
  }
  if (node.type !== "wait" && node.type !== "branch" && node.type !== "while" && node.type !== "intercept") {
    return null;
  }
  return templateOf(node.condition);
}
