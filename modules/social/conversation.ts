export type ChatScope = 'private' | 'team';
export type ConversationSummary = { peer: string; name: string; avatar?: string; id: string; time: number; scope?: ChatScope; teamId?: string; unread?: boolean };
export type ConversationRead = (peer: string, id: string, time: number, scope?: ChatScope) => void;
export const CONVERSATION_ACTIVITY = 'shantu:conversation-activity';

export function conversationKey(peer: string, scope: ChatScope = 'private') { return `${scope}:${peer}`; }

export function reportConversationActivity(item: ConversationSummary) {
  window.dispatchEvent(new CustomEvent(CONVERSATION_ACTIVITY, { detail: item }));
}
