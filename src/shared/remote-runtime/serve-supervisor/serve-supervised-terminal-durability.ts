/** Set by `lany serve` on its lanyd child: '1' when a service manager supervises it, '' otherwise. */
export const LANY_SERVE_SUPERVISED_ENV = 'LANY_SERVE_SUPERVISED'

/** EX_TEMPFAIL: a supervised lanyd had no terminal daemon, so its terminals would die on restart. */
export const LANYD_EXIT_TERMINALS_NOT_DURABLE = 75
