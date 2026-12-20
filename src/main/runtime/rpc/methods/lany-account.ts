import { defineMethod, defineStreamingMethod, type RpcContext } from '../core'
import { rpcCallerOperationKey } from '../callers/rpc-caller-identity'
import type { LanyServerSignIn } from '../../../lany-profiles/lany-server-sign-in'
import { resolveLanyServerSignIn } from '../../../lany-profiles/lany-server-sign-in-slot'
import {
  LanyAccountSelectOrgParams,
  LanyAccountSignInCompleteParams,
  LanyAccountSignInFlowParams,
  LanyAccountSignInStartParams,
  LanyAccountSignInWaitParams,
  LanyAccountUnsubscribeParams
} from '../../../../shared/rpc-contract/lany-account-params'

// Per-process counter: same-millisecond subscriptions must not evict each other's cleanup.
let subscriptionSeq = 0

async function server(): Promise<LanyServerSignIn> {
  const installed = await resolveLanyServerSignIn()
  if (!installed) {
    throw new Error(
      'Signing in to Lany Agent is not available on this host. Update Lany Agent on it.'
    )
  }
  return installed
}

function flowOwner({ caller }: Pick<RpcContext, 'caller'>): string {
  if (!caller) {
    throw new Error('This client cannot sign this host in.')
  }
  return rpcCallerOperationKey(caller)
}

// `workspace`: anyone who can run commands here could run the sign-in in a terminal anyway.
export const LANY_ACCOUNT_METHODS = [
  defineMethod({
    name: 'lanyAccount.status',
    permission: 'workspace',
    share: 'not-shared',
    params: null,
    handler: async () => (await server()).status()
  }),
  defineMethod({
    name: 'lanyAccount.signIn.start',
    permission: 'workspace',
    share: 'not-shared',
    params: LanyAccountSignInStartParams,
    handler: async ({ switchAccount, approveInBrowser }, ctx) =>
      (await server()).startSignIn(flowOwner(ctx), switchAccount ? 'switch-account' : 'sign-in', {
        approveInBrowser
      })
  }),
  defineMethod({
    name: 'lanyAccount.signIn.wait',
    permission: 'workspace',
    share: 'not-shared',
    params: LanyAccountSignInWaitParams,
    handler: async ({ flowId, afterRevision }, ctx) =>
      (await server()).waitSignIn(flowOwner(ctx), flowId, afterRevision, ctx.signal)
  }),
  defineMethod({
    name: 'lanyAccount.signIn.complete',
    permission: 'workspace',
    share: 'not-shared',
    params: LanyAccountSignInCompleteParams,
    handler: async ({ flowId, code, state, redirectUri }, ctx) =>
      (await server()).completeSignIn(flowOwner(ctx), flowId, { code, state, redirectUri })
  }),
  defineMethod({
    name: 'lanyAccount.signIn.cancel',
    permission: 'workspace',
    share: 'not-shared',
    params: LanyAccountSignInFlowParams,
    handler: async ({ flowId }, ctx) => (await server()).cancelSignIn(flowOwner(ctx), flowId)
  }),
  defineMethod({
    name: 'lanyAccount.selectOrg',
    permission: 'workspace',
    share: 'not-shared',
    params: LanyAccountSelectOrgParams,
    handler: async ({ orgId }) => (await server()).selectOrg(orgId)
  }),
  defineMethod({
    name: 'lanyAccount.signOut',
    permission: 'workspace',
    share: 'not-shared',
    params: null,
    handler: async () => (await server()).signOut()
  }),
  defineStreamingMethod({
    name: 'lanyAccount.subscribe',
    permission: 'workspace',
    share: 'not-shared',
    params: null,
    handler: async (_params, { runtime, connectionId }, emit) => {
      const account = await server()
      await new Promise<void>((resolve) => {
        const unsubscribe = account.onChanged((status) => emit({ type: 'status', status }))
        const subscriptionId = `lany-account-${connectionId ?? 'inproc'}-${++subscriptionSeq}`
        runtime.registerSubscriptionCleanup(
          subscriptionId,
          () => {
            unsubscribe()
            emit({ type: 'end' })
            resolve()
          },
          connectionId
        )
        emit({ type: 'ready', subscriptionId, status: account.status() })
      })
    }
  }),
  defineMethod({
    name: 'lanyAccount.unsubscribe',
    permission: 'workspace',
    share: 'not-shared',
    params: LanyAccountUnsubscribeParams,
    handler: async ({ subscriptionId }, { runtime }) => {
      runtime.cleanupSubscription(subscriptionId)
      return { unsubscribed: true }
    }
  })
]
