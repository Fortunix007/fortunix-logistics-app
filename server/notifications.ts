import {
  type NotificationEvent,
  type NotificationType,
  type Order,
  type DeliveryStatus,
  STATUS_DISPLAY_NAMES,
} from "@shared/schema";

export interface INotificationService {
  sendNotification(event: NotificationEvent): Promise<void>;
  notifyStatusChange(order: Order, oldStatus: DeliveryStatus): Promise<void>;
}

const STATUS_TO_NOTIFICATION: Partial<Record<DeliveryStatus, NotificationType>> = {
  "driver_assigned": "driver_assigned",
  "en_route_pickup": "en_route_pickup",
  "collected": "package_collected",
  "in_transit": "in_transit",
  "near_destination": "near_destination",
  "delivered": "delivered",
  "on_hold": "on_hold",
  "cancelled": "cancelled",
};

const NOTIFICATION_MESSAGES: Record<NotificationType, (order: Order) => string> = {
  "booking_confirmed": (order) =>
    `Your delivery order ${order.orderNumber} has been confirmed! Track your package: ${getTrackingUrl(order.trackingCode)}`,
  
  "driver_assigned": (order) =>
    `Great news! A driver has been assigned to your delivery ${order.orderNumber}. They will head to pickup shortly.`,
  
  "en_route_pickup": (order) =>
    `Your driver is on the way to pick up your package for order ${order.orderNumber}. Track live: ${getTrackingUrl(order.trackingCode)}`,
  
  "package_collected": (order) =>
    `Package collected! Your order ${order.orderNumber} is now with the driver and heading your way.`,
  
  "in_transit": (order) =>
    `Your package (${order.orderNumber}) is in transit! Estimated arrival soon. Track: ${getTrackingUrl(order.trackingCode)}`,
  
  "near_destination": (order) =>
    `Almost there! Your driver is near the delivery location for order ${order.orderNumber}. Please be ready to receive.`,
  
  "delivered": (order) =>
    `Delivered! Your package (${order.orderNumber}) has been successfully delivered. Thank you for choosing Fortunix Logistics!`,
  
  "on_hold": (order) =>
    `Your order ${order.orderNumber} is on hold while we find an available driver. We'll notify you once assigned.`,
  
  "cancelled": (order) =>
    `Your order ${order.orderNumber} has been cancelled. If you have questions, please contact support@fortunixlogistics.com`,
};

function getTrackingUrl(trackingCode: string): string {
  return `https://fortunixlogistics.com/track/${trackingCode}`;
}

export class NotificationService implements INotificationService {
  async sendNotification(event: NotificationEvent): Promise<void> {
    console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━");
    console.log("📱 NOTIFICATION SERVICE");
    console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━");
    console.log(`Type: ${event.type.toUpperCase()}`);
    console.log(`Order: ${event.orderNumber}`);
    console.log(`Tracking: ${event.trackingCode}`);
    console.log(`To: ${event.recipientName} (${event.recipientPhone})`);
    console.log(`Message: ${event.message}`);
    console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━");
    console.log("🔌 Ready for SMS/WhatsApp integration (Twilio, etc.)");
    console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n");
  }

  async notifyStatusChange(order: Order, oldStatus: DeliveryStatus): Promise<void> {
    const newStatus = order.status;
    
    if (oldStatus === newStatus) {
      return;
    }

    const notificationType = STATUS_TO_NOTIFICATION[newStatus];
    if (!notificationType) {
      return;
    }

    const messageGenerator = NOTIFICATION_MESSAGES[notificationType];
    const message = messageGenerator(order);

    const recipientPhone = order.dropoffContact.phone;
    const recipientName = order.dropoffContact.name;

    const event: NotificationEvent = {
      type: notificationType,
      orderId: order.id,
      orderNumber: order.orderNumber,
      trackingCode: order.trackingCode,
      recipientPhone,
      recipientName,
      message,
      metadata: {
        oldStatus,
        newStatus,
        statusDisplayName: STATUS_DISPLAY_NAMES[newStatus],
      },
    };

    await this.sendNotification(event);
  }

  async notifyBookingConfirmed(order: Order): Promise<void> {
    const message = NOTIFICATION_MESSAGES["booking_confirmed"](order);

    const event: NotificationEvent = {
      type: "booking_confirmed",
      orderId: order.id,
      orderNumber: order.orderNumber,
      trackingCode: order.trackingCode,
      recipientPhone: order.dropoffContact.phone,
      recipientName: order.dropoffContact.name,
      message,
      metadata: {
        pickupAddress: order.pickupAddress,
        dropoffAddress: order.dropoffAddress,
        deliveryFee: order.deliveryFee,
      },
    };

    await this.sendNotification(event);
  }
}

export const notificationService = new NotificationService();
