export abstract class BlizzardError extends Error {
  constructor(
    message: string,
    readonly status?: number,
  ) {
    super(message);
  }
}

export class BlizzardAuthError extends BlizzardError {
  override readonly name = 'BlizzardAuthError';
}

export class BlizzardApiError extends BlizzardError {
  override readonly name = 'BlizzardApiError';
}
