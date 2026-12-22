// Forms of the steps that check conditions, hold other steps or start a command: wait, if, loop, command.

import { useState } from "react";
import { useT, type Translator } from "../../i18n";
import {
  MAX_JITTER,
  MAX_UNTIL_GONE_TRIES,
  type ClickAction,
  type ClickImageStep,
  type CommandStep,
  type IfStep,
  type LoopMode,
  type LoopStep,
  type OnFailure,
  type OnFound,
  type OnTimeout,
  type WaitStep,
} from "../../types/scenario";
import { Checkbox, Field, NumberInput, PauseInput, Select, type Option } from "../../ui";
import { CommandFields } from "./CommandFields";
import { ConditionEditor } from "./ConditionEditor";
import { conditionHasPoint, defaultCondition } from "./defaults";
import { ImageConditionFields } from "./ImageConditionFields";
import { mouseButtonOptions, type StepFormProps } from "./InputStepForms";

const POLL_MIN_MS = 20;
const POLL_MAX_MS = 60_000;

interface TimingFieldsProps {
  pollMs: number;
  timeoutMs: number;
  timeoutHint: string;
  disabled: boolean;
  onPoll: (pollMs: number) => void;
  onTimeout: (timeoutMs: number) => void;
}

function TimingFields({ pollMs, timeoutMs, timeoutHint, disabled, onPoll, onTimeout }: TimingFieldsProps) {
  const { t } = useT();
  return (
    <>
      <Field label={t("steps.fields.pollMs")} hint={t("steps.fields.pollHint")}>
        <NumberInput
          value={pollMs}
          min={POLL_MIN_MS}
          max={POLL_MAX_MS}
          suffix={t("common.ms")}
          disabled={disabled}
          invalid={pollMs < POLL_MIN_MS || pollMs > POLL_MAX_MS}
          onChange={onPoll}
        />
      </Field>
      <Field label={t("steps.fields.timeout")} hint={timeoutHint}>
        <NumberInput
          value={timeoutMs}
          min={0}
          wide
          suffix={t("common.ms")}
          disabled={disabled}
          invalid={timeoutMs < 0}
          onChange={onTimeout}
        />
      </Field>
    </>
  );
}

type FoundChoice = "none" | "center" | "offset";

interface WaitFormProps extends StepFormProps<WaitStep> {
  /** A wait block of a graph: where a timeout leads is drawn as a link. */
  hideOnTimeout?: boolean;
}

export function WaitForm({ step, onChange, disabled, env, hideOnTimeout }: WaitFormProps) {
  const { t } = useT();
  const timeoutOptions: Array<Option<OnTimeout>> = [
    { value: "stop", label: t("steps.fields.onTimeoutStop") },
    { value: "continue", label: t("steps.fields.onTimeoutContinue") },
  ];

  return (
    <>
      <ConditionEditor
        value={step.condition}
        mode={env.mode}
        target={env.target}
        scenarioId={env.scenarioId}
        disabled={disabled}
        onChange={(condition) =>
          // Only a found image has a place to click.
          onChange({
            ...step,
            condition,
            onFound: condition.kind === "imageFound" ? step.onFound : { kind: "none" },
            rememberFound: conditionHasPoint(condition) ? step.rememberFound : false,
          })
        }
      />
      <OnFoundFields
        conditionKind={step.condition.kind}
        onFound={step.onFound}
        disabled={disabled}
        onChange={(onFound) => onChange({ ...step, onFound })}
      />
      <RememberFoundField
        condition={step.condition}
        checked={step.rememberFound}
        disabled={disabled}
        onChange={(rememberFound) => onChange({ ...step, rememberFound })}
      />
      <TimingFields
        pollMs={step.pollMs}
        timeoutMs={step.timeoutMs}
        timeoutHint={t("steps.fields.waitTimeoutHint")}
        disabled={disabled}
        onPoll={(pollMs) => onChange({ ...step, pollMs })}
        onTimeout={(timeoutMs) => onChange({ ...step, timeoutMs })}
      />
      {hideOnTimeout ? null : (
        <Field label={t("steps.fields.onTimeout")}>
          <Select
            value={step.onTimeout}
            options={timeoutOptions}
            disabled={disabled || step.timeoutMs === 0}
            onChange={(onTimeout) => onChange({ ...step, onTimeout })}
          />
        </Field>
      )}
    </>
  );
}

interface IfFormProps extends StepFormProps<IfStep> {
  /** Replaces the hint under the timeout: a branch block names its outputs there. */
  timeoutHint?: string;
}

export function IfForm({ step, onChange, disabled, env, timeoutHint }: IfFormProps) {
  const { t } = useT();
  return (
    <>
      <ConditionEditor
        value={step.condition}
        mode={env.mode}
        target={env.target}
        scenarioId={env.scenarioId}
        disabled={disabled}
        onChange={(condition) =>
          onChange({
            ...step,
            condition,
            onFound: condition.kind === "imageFound" ? step.onFound : { kind: "none" },
            rememberFound: conditionHasPoint(condition) ? step.rememberFound : false,
          })
        }
      />
      <OnFoundFields
        conditionKind={step.condition.kind}
        onFound={step.onFound}
        disabled={disabled}
        onChange={(onFound) => onChange({ ...step, onFound })}
      />
      <RememberFoundField
        condition={step.condition}
        checked={step.rememberFound}
        disabled={disabled}
        onChange={(rememberFound) => onChange({ ...step, rememberFound })}
      />
      <TimingFields
        pollMs={step.pollMs}
        timeoutMs={step.timeoutMs}
        timeoutHint={timeoutHint ?? t("steps.fields.ifTimeoutHint")}
        disabled={disabled}
        onPoll={(pollMs) => onChange({ ...step, pollMs })}
        onTimeout={(timeoutMs) => onChange({ ...step, timeoutMs })}
      />
    </>
  );
}

export function CommandForm({ step, onChange, disabled }: StepFormProps<CommandStep>) {
  const { t } = useT();
  const failureOptions: Array<Option<OnFailure>> = [
    { value: "stop", label: t("steps.fields.onTimeoutStop") },
    { value: "continue", label: t("steps.fields.onTimeoutContinue") },
  ];
  return (
    <>
      <CommandFields value={step.command} disabled={disabled} onChange={(command) => onChange({ ...step, command })} />
      <Field label={t("steps.command.onFailure")} hint={t("steps.command.onFailureHint")}>
        <Select
          value={step.onFailure}
          options={failureOptions}
          disabled={disabled}
          onChange={(onFailure) => onChange({ ...step, onFailure })}
        />
      </Field>
    </>
  );
}

export function LoopForm({ step, onChange, disabled, env }: StepFormProps<LoopStep>) {
  const { t } = useT();
  const mode = step.mode;
  const modeOptions: Array<Option<LoopMode["kind"]>> = [
    { value: "count", label: t("steps.fields.loopCount") },
    { value: "while", label: t("steps.fields.loopWhile") },
    { value: "forever", label: t("steps.fields.loopForever") },
  ];

  const setKind = (kind: LoopMode["kind"]) => {
    if (kind === mode.kind) {
      return;
    }
    switch (kind) {
      case "count":
        onChange({ ...step, mode: { kind: "count", times: 2 } });
        break;
      case "while":
        onChange({ ...step, mode: { kind: "while", condition: defaultCondition("imageFound", env.mode) } });
        break;
      case "forever":
        onChange({ ...step, mode: { kind: "forever" } });
        break;
      default: {
        const unreachable: never = kind;
        throw new Error(`Unknown loop mode: ${String(unreachable)}`);
      }
    }
  };

  return (
    <>
      <Field
        label={t("steps.fields.loopMode")}
        hint={mode.kind === "while" ? t("steps.fields.loopWhileHint") : undefined}
      >
        <Select value={mode.kind} options={modeOptions} disabled={disabled} onChange={setKind} />
        {mode.kind === "count" ? (
          <NumberInput
            value={mode.times}
            min={1}
            suffix={t("common.times")}
            disabled={disabled}
            invalid={mode.times < 1}
            title={t("steps.fields.loopTimes")}
            onChange={(times) => onChange({ ...step, mode: { kind: "count", times } })}
          />
        ) : null}
      </Field>
      {mode.kind === "while" ? (
        <ConditionEditor
          value={mode.condition}
          mode={env.mode}
          target={env.target}
          scenarioId={env.scenarioId}
          disabled={disabled}
          onChange={(condition) =>
            onChange({
              ...step,
              mode: { kind: "while", condition },
              rememberFound: conditionHasPoint(condition) ? step.rememberFound : false,
            })
          }
        />
      ) : null}
      {mode.kind === "while" ? (
        <RememberFoundField
          condition={mode.condition}
          checked={step.rememberFound}
          disabled={disabled}
          onChange={(rememberFound) => onChange({ ...step, rememberFound })}
        />
      ) : null}
      <Field label={t("steps.fields.loopPause")}>
        <PauseInput
          value={step.pauseBetween}
          disabled={disabled}
          onChange={(pauseBetween) => onChange({ ...step, pauseBetween })}
        />
      </Field>
    </>
  );
}

function RememberFoundField({
  condition,
  checked,
  disabled,
  onChange,
}: {
  condition: WaitStep["condition"];
  checked: boolean;
  disabled: boolean;
  onChange: (checked: boolean) => void;
}) {
  const { t } = useT();
  if (!conditionHasPoint(condition)) {
    return null;
  }
  return (
    <div className="inspector-check">
      <Checkbox
        checked={checked}
        disabled={disabled}
        label={t("steps.fields.rememberFound")}
        title={t("steps.fields.rememberFoundHint")}
        onChange={onChange}
      />
    </div>
  );
}

function OnFoundFields({
  conditionKind,
  onFound,
  disabled,
  onChange,
}: {
  conditionKind: WaitStep["condition"]["kind"];
  onFound: OnFound;
  disabled: boolean;
  onChange: (onFound: OnFound) => void;
}) {
  const translator = useT();
  const { t } = translator;
  const hasOffset = onFound.kind === "click" && (onFound.offsetX !== 0 || onFound.offsetY !== 0);
  const [offsetOpen, setOffsetOpen] = useState(hasOffset);
  if (conditionKind !== "imageFound") {
    return null;
  }
  const button = onFound.kind === "click" ? onFound.button : "left";
  const offsetX = onFound.kind === "click" ? onFound.offsetX : 0;
  const offsetY = onFound.kind === "click" ? onFound.offsetY : 0;
  const jitter = onFound.kind === "click" ? onFound.jitter : 0;
  const choice: FoundChoice = onFound.kind === "none" ? "none" : offsetOpen || hasOffset ? "offset" : "center";
  const foundOptions: Array<Option<FoundChoice>> = [
    { value: "none", label: t("steps.fields.onFoundNone") },
    { value: "center", label: t("steps.fields.onFoundCenter") },
    { value: "offset", label: t("steps.fields.onFoundOffset") },
  ];
  const setChoice = (next: FoundChoice) => {
    switch (next) {
      case "none":
        setOffsetOpen(false);
        onChange({ kind: "none" });
        break;
      case "center":
        setOffsetOpen(false);
        onChange({ kind: "click", button, offsetX: 0, offsetY: 0, jitter });
        break;
      case "offset":
        setOffsetOpen(true);
        onChange({ kind: "click", button, offsetX, offsetY, jitter });
        break;
      default: {
        const unreachable: never = next;
        throw new Error(`Unknown choice: ${String(unreachable)}`);
      }
    }
  };
  return (
    <>
      <Field label={t("steps.fields.onFound")}>
        <Select value={choice} options={foundOptions} disabled={disabled} onChange={setChoice} />
        {onFound.kind === "click" ? (
          <Select
            value={onFound.button}
            options={mouseButtonOptions(translator)}
            disabled={disabled}
            title={t("steps.fields.button")}
            onChange={(nextButton) => onChange({ ...onFound, button: nextButton })}
          />
        ) : null}
      </Field>
      {onFound.kind === "click" && choice === "offset" ? (
        <Field label={t("steps.fields.offset")} hint={t("steps.fields.offsetHint")}>
          <label className="position-input-axis">
            <span className="pause-input-word">{t("steps.fields.offsetX")}</span>
            <NumberInput value={onFound.offsetX} disabled={disabled} onChange={(next) => onChange({ ...onFound, offsetX: next })} />
          </label>
          <label className="position-input-axis">
            <span className="pause-input-word">{t("steps.fields.offsetY")}</span>
            <NumberInput
              value={onFound.offsetY}
              suffix={t("steps.fields.px")}
              disabled={disabled}
              onChange={(next) => onChange({ ...onFound, offsetY: next })}
            />
          </label>
        </Field>
      ) : null}
      {onFound.kind === "click" ? <JitterField value={onFound.jitter} disabled={disabled} onChange={(next) => onChange({ ...onFound, jitter: next })} /> : null}
    </>
  );
}

function JitterField({
  value,
  disabled,
  onChange,
}: {
  value: number;
  disabled: boolean;
  onChange: (value: number) => void;
}) {
  const { t } = useT();
  return (
    <Field label={t("steps.fields.jitter")} hint={t("steps.fields.jitterHint")}>
      <NumberInput
        value={value}
        min={0}
        max={MAX_JITTER}
        suffix={t("steps.fields.px")}
        disabled={disabled}
        invalid={value < 0 || value > MAX_JITTER}
        onChange={onChange}
      />
    </Field>
  );
}

export function ClickImageForm({ step, onChange, disabled, env }: StepFormProps<ClickImageStep>) {
  const translator: Translator = useT();
  const { t } = translator;
  const actions: Array<Option<ClickAction>> = [
    { value: "click", label: t("steps.clickActions.click") },
    { value: "double", label: t("steps.clickActions.double") },
  ];
  return (
    <>
      <ImageConditionFields
        value={{ kind: "imageFound", template: step.template, area: step.area, threshold: step.threshold }}
        mode={env.mode}
        target={env.target}
        scenarioId={env.scenarioId}
        disabled={disabled}
        onChange={(image) => onChange({ ...step, template: image.template, area: image.area, threshold: image.threshold })}
      />
      <Field label={t("steps.fields.button")}>
        <Select
          value={step.button}
          options={mouseButtonOptions(translator)}
          disabled={disabled}
          onChange={(button) => onChange({ ...step, button })}
        />
      </Field>
      <Field label={t("steps.fields.action")}>
        <Select value={step.action} options={actions} disabled={disabled} onChange={(action) => onChange({ ...step, action })} />
      </Field>
      <Field label={t("steps.fields.offset")} hint={t("steps.fields.offsetHint")}>
        <label className="position-input-axis">
          <span className="pause-input-word">{t("steps.fields.offsetX")}</span>
          <NumberInput value={step.offsetX} disabled={disabled} onChange={(offsetX) => onChange({ ...step, offsetX })} />
        </label>
        <label className="position-input-axis">
          <span className="pause-input-word">{t("steps.fields.offsetY")}</span>
          <NumberInput
            value={step.offsetY}
            suffix={t("steps.fields.px")}
            disabled={disabled}
            onChange={(offsetY) => onChange({ ...step, offsetY })}
          />
        </label>
      </Field>
      <JitterField value={step.jitter} disabled={disabled} onChange={(jitter) => onChange({ ...step, jitter })} />
      <TimingFields
        pollMs={step.pollMs}
        timeoutMs={step.timeoutMs}
        timeoutHint={t("steps.fields.waitTimeoutHint")}
        disabled={disabled}
        onPoll={(pollMs) => onChange({ ...step, pollMs })}
        onTimeout={(timeoutMs) => onChange({ ...step, timeoutMs })}
      />
      <div className="inspector-check">
        <Checkbox
          checked={step.untilGone}
          disabled={disabled}
          label={t("steps.fields.untilGone")}
          title={t("steps.fields.untilGoneHint")}
          onChange={(untilGone) => onChange({ ...step, untilGone })}
        />
      </div>
      {step.untilGone ? (
        <>
          <Field label={t("steps.fields.untilGoneTries")}>
            <NumberInput
              value={step.untilGoneTries}
              min={1}
              max={MAX_UNTIL_GONE_TRIES}
              disabled={disabled}
              invalid={step.untilGoneTries < 1 || step.untilGoneTries > MAX_UNTIL_GONE_TRIES}
              onChange={(untilGoneTries) => onChange({ ...step, untilGoneTries })}
            />
          </Field>
          <Field label={t("steps.fields.gonePause")}>
            <NumberInput
              value={step.gonePauseMs}
              min={0}
              suffix={t("common.ms")}
              disabled={disabled}
              invalid={step.gonePauseMs < 0}
              onChange={(gonePauseMs) => onChange({ ...step, gonePauseMs })}
            />
          </Field>
        </>
      ) : null}
    </>
  );
}
