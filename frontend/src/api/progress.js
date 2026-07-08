import { api } from './client.js';

export const getMyTopicProgress = () => api('/progress/topics');
export const updateTopicProgress = (slug, body) =>
  api(`/progress/topics/${slug}`, { method: 'PUT', body });
export const getDueQuestions = (topic, limit = 20) =>
  api(`/progress/questions/due?limit=${limit}${topic ? `&topic=${topic}` : ''}`);
export const reviewQuestion = (id, quality) =>
  api(`/progress/questions/${id}/review`, { method: 'POST', body: { quality } });
export const getPracticeStats = () => api('/progress/questions/stats');
