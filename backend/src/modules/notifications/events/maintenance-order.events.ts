export class MaintenanceOrderStatusChangedEvent {
  constructor(
    public readonly maintenanceOrder: any,
    public readonly actionName: string,
    public readonly targetStatus: string,
    public readonly actorContext?: { id: string; role: string },
    public readonly comment?: string,
    public readonly reason?: string,
  ) {}
}
