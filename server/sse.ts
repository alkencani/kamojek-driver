import { Response } from 'express';

/**
 * Lightweight Server-Sent Events (SSE) broadcaster for real-time order status & chat sync.
 * Clients can pair this with standard REST polling as a reliable fallback.
 */
export class OrderEventHub {
  private channels = new Map<string, Set<Response>>();

  subscribe(orderId: string, res: Response): () => void {
    let set = this.channels.get(orderId);
    if (!set) {
      set = new Set();
      this.channels.set(orderId, set);
    }
    set.add(res);

    return () => {
      const current = this.channels.get(orderId);
      if (!current) return;
      current.delete(res);
      if (current.size === 0) {
        this.channels.delete(orderId);
      }
    };
  }

  publish(orderId: string, event: string, data: unknown): void {
    const clients = this.channels.get(orderId);
    if (!clients || clients.size === 0) return;
    const payload = `event: ${event}\ndata: ${JSON.stringify(data)}\n\n`;
    for (const res of clients) {
      try {
        res.write(payload);
      } catch {
        clients.delete(res);
      }
    }
  }
}
