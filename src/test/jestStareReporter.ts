import { execFileSync } from 'node:child_process'
import { mkdirSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import type { Reporter, TestModule } from 'vitest/node'

export default class JestStareReporter implements Reporter {
  private readonly outputDir = 'jest-stare'
  private startTime = Date.now()

  onInit(): void {
    this.startTime = Date.now()
  }

  onTestRunEnd(testModules: ReadonlyArray<TestModule>): void {
    const outputPath = path.resolve(process.cwd(), this.outputDir)
    const resultsFile = path.join(outputPath, 'jest-results.json')

    let numTotalTests = 0
    let numPassedTests = 0
    let numFailedTests = 0
    let numPendingTests = 0
    let numTodoTests = 0

    const testResults = testModules.map((mod) => {
      const assertions = [...mod.children.allTests()].map((test) => {
        const result = test.result()
        const state = result.state
        const status =
          state === 'passed' || state === 'failed' || state === 'pending'
            ? state
            : state === 'skipped'
              ? 'pending'
              : 'todo'

        return {
          ancestorTitles: test.parent?.type === 'suite' ? [test.parent.name] : [],
          duration: Math.round(test.diagnostic()?.duration ?? 0),
          failureMessages: (result.errors ?? []).map((err) => err.stack ?? err.message ?? String(err)),
          fullName: test.fullName,
          location: null,
          status,
          title: test.name,
        }
      })

      const suitePassed = assertions.filter((t) => t.status === 'passed').length
      const suiteFailed = assertions.filter((t) => t.status === 'failed').length
      const suitePending = assertions.filter((t) => t.status === 'pending').length
      const suiteTodo = assertions.filter((t) => t.status === 'todo').length

      numTotalTests += assertions.length
      numPassedTests += suitePassed
      numFailedTests += suiteFailed
      numPendingTests += suitePending
      numTodoTests += suiteTodo

      const durationMs = Math.round(
        assertions.reduce((sum, item) => sum + item.duration, 0),
      )

      return {
        failureMessage: null,
        numFailingTests: suiteFailed,
        numPassingTests: suitePassed,
        numPendingTests: suitePending,
        numTodoTests: suiteTodo,
        perfStats: {
          end: this.startTime + durationMs,
          runtime: durationMs,
          slow: false,
          start: this.startTime,
        },
        testFilePath: mod.moduleId,
        testResults: assertions,
      }
    })

    const aggregated = {
      numFailedTestSuites: testResults.filter((s) => s.numFailingTests > 0).length,
      numFailedTests,
      numPassedTestSuites: testResults.filter((s) => s.numFailingTests === 0).length,
      numPassedTests,
      numPendingTestSuites: testResults.filter(
        (s) => s.numPassingTests === 0 && s.numFailingTests === 0 && s.numPendingTests > 0,
      ).length,
      numPendingTests,
      numRuntimeErrorTestSuites: 0,
      numTodoTests,
      numTotalTestSuites: testResults.length,
      numTotalTests,
      openHandles: [],
      snapshot: {
        added: 0,
        didUpdate: false,
        failure: false,
        filesAdded: 0,
        filesRemoved: 0,
        filesRemovedList: [],
        filesUnmatched: 0,
        filesUpdated: 0,
        matched: 0,
        total: 0,
        unchecked: 0,
        uncheckedKeysByFile: [],
        unmatched: 0,
        updated: 0,
      },
      startTime: this.startTime,
      success: numFailedTests === 0,
      testResults,
    }

    mkdirSync(outputPath, { recursive: true })
    writeFileSync(resultsFile, JSON.stringify(aggregated, null, 2), 'utf8')

    const jestStareBin = path.resolve(process.cwd(), 'node_modules/.bin/jest-stare')
    execFileSync(
      jestStareBin,
      [resultsFile, this.outputDir, '--coverageLink=../coverage/index.html'],
      { stdio: 'inherit' },
    )
  }
}
