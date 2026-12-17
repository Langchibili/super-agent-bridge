import * as assert from 'assert';
import {
	hasAgentCompletionEntry,
	hasCompletionEntry,
	getHandoffBlockReason
} from '../extension';

// You can import and use all API from the 'vscode' module
// as well as import your extension to test it
import * as vscode from 'vscode';
// import * as myExtension from '../../extension';

suite('Extension Test Suite', () => {
	vscode.window.showInformationMessage('Start all tests.');

	test('Sample test', () => {
		assert.strictEqual(-1, [1, 2, 3].indexOf(5));
		assert.strictEqual(-1, [1, 2, 3].indexOf(0));
	});

	test('handoff guard blocks early, unfinished, and cooldown calls', () => {
		assert.strictEqual(
			getHandoffBlockReason(199_999, false, false, 0, 100_000, 0),
			'HANDOFF BLOCKED: You have used less than 50% of your session context and have not marked your current task complete. Finish your current task first—do NOT open a new chat yet.'
		);
		assert.match(
			getHandoffBlockReason(200_000, false, false, 0, 100_000, 0) ?? '',
			/HANDOFF BLOCKED: You have not marked your current task complete/
		);
		assert.match(
			getHandoffBlockReason(200_000, true, true, 0, 100_000, 50_001) ?? '',
			/HANDOFF BLOCKED: A handoff was already attempted within the last 60 seconds/
		);
	});

	test('handoff guard allows completed tasks at 50% and emergency handoff at 95%', () => {
		assert.strictEqual(getHandoffBlockReason(200_000, true, true, 0, 100_000, 0), undefined);
		assert.strictEqual(getHandoffBlockReason(380_000, false, false, 0, 100_000, 0), undefined);
	});

	test('completion detection requires the latest status to be done', () => {
		assert.strictEqual(hasCompletionEntry('STATUS: DONE\nEvidence verified.'), true);
		assert.strictEqual(hasCompletionEntry('## ASKED / DONE / EVIDENCE: tests passed'), true);
		assert.strictEqual(hasCompletionEntry('STATUS: DONE\nSTATUS: PARTIAL'), false);
		assert.strictEqual(hasCompletionEntry('Work is DONE, but no completion status was recorded.'), false);
	});

	test('response completion is attributed to the requested agent', () => {
		assert.strictEqual(
			hasAgentCompletionEntry('AGENT: 01-documenter\nSTATUS: DONE\nEvidence recorded.', '01-documenter'),
			true
		);
		assert.strictEqual(
			hasAgentCompletionEntry('AGENT: 02-builder\nSTATUS: DONE\nAGENT: 01-documenter\nSTATUS: PARTIAL', '01-documenter'),
			false
		);
		assert.strictEqual(
			hasAgentCompletionEntry('AGENT: 02-builder\nSTATUS: DONE', '01-documenter'),
			false
		);
	});
});
