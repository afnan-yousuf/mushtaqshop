import Supplier from "@/models/Supplier";
import { contactHandlers } from "@/lib/contact-handlers";

export const { GET, POST, PUT, DELETE } = contactHandlers(Supplier);
