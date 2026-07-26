import { validateResponseGoalConfig } from "./config.js";
import type { EngineError, Result } from "./errors.js";
import type { ResponseGoal, ResponseGoalConfig, TaskContext } from "./types.js";

export function selectGoal(
  context: TaskContext,
  config: ResponseGoalConfig,
): Result<ResponseGoal, EngineError> {
  const validated = validateResponseGoalConfig(config);
  if (!validated.ok) return validated;

  const taskType = nonEmpty(context.taskType);
  if (!taskType) return goalNotFound("task type");

  const taskPolicy = validated.value.taskTypes?.[taskType];
  if (!taskPolicy) return goalNotFound("task type", taskType);

  const consumer = nonEmpty(context.consumer)
    ?? nonEmpty(taskPolicy.consumer)
    ?? nonEmpty(validated.value.defaults?.consumer);
  if (!consumer) return goalNotFound("consumer");

  const decision = nonEmpty(context.decision)
    ?? nonEmpty(taskPolicy.decision)
    ?? nonEmpty(validated.value.consumers?.[consumer]?.decision)
    ?? nonEmpty(validated.value.defaults?.decision);
  if (!decision) return goalNotFound("decision");

  return { ok: true, value: { taskType, consumer, decision } };
}

function nonEmpty(value: string | undefined): string | undefined {
  return value?.trim() || undefined;
}

function goalNotFound(field: string, value?: string): Result<never, EngineError> {
  return {
    ok: false,
    error: {
      code: "GOAL_NOT_FOUND",
      message: value
        ? `No configured goal could resolve ${field} '${value}'.`
        : `No configured goal could resolve ${field}.`,
    },
  };
}
