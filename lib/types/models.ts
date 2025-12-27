export type SessionRecord = {
  id: string;
  title: string;
  created_at: string;
  current_generation_id: number;
  intro_message_id: number | null;
};

export type SessionIntroRecord = {
  session_id: string;
  user_prompt: string | null;
  assistant_message: string;
  user_message_id: number | null;
  assistant_message_id: number | null;
  created_at: string;
  updated_at: string;
};

export type GenerationRecord = {
  id: number;
  session_id: string;
  parent_id: number | null;
  created_at: string;
  note: string | null;
};

export type MessageRecord = {
  id: number;
  session_id: string;
  generation_id: number;
  role: "user" | "assistant" | "system";
  content: string;
  created_at: string;
  edited_from_id: number | null;
};

export type SceneRecord = {
  id: number;
  session_id: string;
  generation_id: number;
  in_game_date: string | null;
  time_of_day: string | null;
  location: string | null;
  notes: string | null;
};

export type TaskRecord = {
  id: number;
  task_id: string;
  session_id: string;
  generation_id: number;
  status: "active" | "done" | "archived";
  content: string;
};

export type EntityRecord = {
  uuid: string;
  session_id: string;
  created_generation_id: number;
};

export type EntityNameRecord = {
  id: number;
  entity_uuid: string;
  generation_id: number;
  name: string;
};

export type EntityObservationRecord = {
  id: number;
  entity_uuid: string;
  generation_id: number;
  content: string;
};

export type RelationRecord = {
  id: number;
  session_id: string;
  from_entity_uuid: string;
  to_entity_uuid: string;
  relation: string;
  generation_id: number;
};

export type DeletionRecord = {
  id: number;
  session_id: string;
  generation_id: number;
  target_type: "entity" | "relation" | "message" | "task" | "observation";
  target_id: string;
};

export type EntityView = {
  uuid: string;
  name: string;
  observations: EntityObservationRecord[];
  relations: RelationRecord[];
};
