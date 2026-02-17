import { Response } from 'express';  // Assuming you're using Express

export interface ErrorType {
    status: number;
    message: string;
}

export interface successType {
    status: number;
    message: string;
}

// Success Status Codes
export const SuccessStatusCodes = {
    200: { name: "OK", meaning: "Successful Request." },
    201: { name: "Created", meaning: "Successfully created." },
    202: { name: "Accepted", meaning: "Asynchronous Request. Response will be sent to configured Webhook." },
    204: { name: "No Content", meaning: "Successful with no Response." }
};

export class ErrorTypes {
    static BadRequest: ErrorType = { status: 400, message: "Bad Request" };
    static Unauthorized: ErrorType = { status: 401, message: "Unauthorized" };
    static Forbidden: ErrorType = { status: 403, message: "Forbidden" };
    static NotFound: ErrorType = { status: 404, message: "Not Found" };
    static Conflict: ErrorType = { status: 409, message: "Data already present" }; 
    static UnprocessableEntity: ErrorType = { status: 422, message: "Unprocessable Entity" };
    static TooManyRequests: ErrorType = { status: 429, message: "Too Many Requests" };
    static InternalServerError: ErrorType = { status: 500, message: "Internal Server Error" };
}



export type ResponseStatus = 'success' | 'error';

// Improved sendResponse function with proper types
export const sendResponse = (
    res: Response,
    status: ResponseStatus,
    code: number,
    message: string,
    data: any = []
) => {
    return res.status(code).json({
        status, // Shortened from status: status
        code,
        message,
        data,
    });
};