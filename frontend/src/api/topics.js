import { api } from './client.js';

export const getTopics = () => api('/topics');
export const getTopic = (slug) => api(`/topics/${slug}`);
export const getTopicQuestions = (slug) => api(`/topics/${slug}/questions`);
