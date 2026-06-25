import { Response } from 'express';

interface ApiSuccessOptions<T> {
  res: Response;
  statusCode?: number;
  message: string;
  data?: T;
}

interface ApiErrorOptions {
  res: Response;
  statusCode?: number;
  message: string;
}

export const sendSuccess = <T>({ res, statusCode = 200, message, data }: ApiSuccessOptions<T>) => {
  res.status(statusCode).json({ success: true, message, data });
};

export const sendError = ({ res, statusCode = 500, message }: ApiErrorOptions) => {
  res.status(statusCode).json({ success: false, message });
};
