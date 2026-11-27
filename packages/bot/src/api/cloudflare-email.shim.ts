/** Node stand-in for the Workers-only `cloudflare:email` module (unit tests). */
export class EmailMessage {
  constructor(
    public readonly from: string,
    public readonly to: string,
    public readonly raw: string,
  ) {}
}
