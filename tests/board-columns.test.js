import test from 'node:test';
import assert from 'node:assert/strict';
import { BOARD_COLUMNS, statusAfterBoardDrop, tasksInBoardColumn } from '../src/core/board-columns.js';

test('three board columns show tasks with every existing status exactly once', () => {
  const tasks = ['backlog', 'todo', 'progress', 'review', 'done'].map(status => ({ status }));
  assert.deepEqual(
    BOARD_COLUMNS.map(column => column.name),
    ['To Do', 'In Progress', 'Done'],
  );
  assert.deepEqual(
    BOARD_COLUMNS.map(column => tasksInBoardColumn(tasks, column.id).map(task => task.status)),
    [['backlog', 'todo'], ['progress', 'review'], ['done']],
  );
  assert.deepEqual(
    tasks.map(task => task.status),
    ['backlog', 'todo', 'progress', 'review', 'done'],
  );
});

test('reordering within a grouped column preserves the original task status', () => {
  assert.equal(statusAfterBoardDrop('backlog', 'todo'), 'backlog');
  assert.equal(statusAfterBoardDrop('review', 'progress'), 'review');
  assert.equal(statusAfterBoardDrop('review', 'todo'), 'todo');
  assert.equal(statusAfterBoardDrop('backlog', 'done'), 'done');
});
