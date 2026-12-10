import { ST } from './constants.js';

export const BOARD_COLUMNS = [ST.todo, ST.progress, ST.done];
const legacyColumns = { backlog: 'todo', review: 'progress' };

export function boardColumnOf(status) {
  if (status === 'done' || status === 'progress') return status;
  return Object.hasOwn(legacyColumns, status) ? legacyColumns[status] : 'todo';
}

export function tasksInBoardColumn(tasks, column) {
  return tasks.filter(task => boardColumnOf(task.status) === column);
}

export function statusAfterBoardDrop(status, column) {
  return boardColumnOf(status) === column ? status : column;
}
