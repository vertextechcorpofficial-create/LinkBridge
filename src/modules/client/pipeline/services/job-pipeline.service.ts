// src/modules/client/pipeline/services/job-pipeline.service.ts
// Thin facade re-exporting decomposed job pipeline service modules.

export {
  getJobApplicationCount,
  canModifyJobPipeline,
  getJobCompanyId,
} from "./pipeline-directus";

export {
  snapshotCompanyPipeline,
  bootstrapJobPipeline,
  getJobPipeline,
  getJobPipelinesForJobs,
} from "./pipeline-snapshot";

export {
  addJobPipelineStage,
  updateJobPipelineStage,
  deleteJobPipelineStage,
  updateJobPipelineTransitions,
  reorderJobPipelineStages,
  assignInitialStageToApplication,
} from "./pipeline-crud";

export {
  getAssessmentMoveRequirement,
  notifyFreelancerOfAssessmentOutcome,
  transitionApplicationStage,
  type AssessmentMoveRequirement,
  type TransitionStageParams,
  type TransitionStageResult,
} from "./pipeline-transition";

export {
  syncInterviewsOnTerminalStage,
  syncInterviewsOnCandidateHire,
  type TerminalStageType,
} from "./pipeline-terminal-sync";
