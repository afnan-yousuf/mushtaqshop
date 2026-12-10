import Customer from "@/models/Customer";
import { contactHandlers } from "@/lib/contact-handlers";

export const { GET, POST, PUT, DELETE } = contactHandlers(Customer);
