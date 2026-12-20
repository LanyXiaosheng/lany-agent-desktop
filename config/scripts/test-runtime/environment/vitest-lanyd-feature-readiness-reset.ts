// A startLanyd test that fails partway must not leave latches closed: later tests in the worker would wait 10 s.
import { afterEach } from 'vitest'
import { _resetLanydFeatureReadinessForTests } from '../../../../src/main/runtime/rpc/startup/lanyd-readiness'

afterEach(() => {
  _resetLanydFeatureReadinessForTests()
})
