import { toast } from "sonner";

export const handleSuccess = (message) => {
  toast.success(message);
};

export const handleError = (message) => {
  toast.error(message);
};
