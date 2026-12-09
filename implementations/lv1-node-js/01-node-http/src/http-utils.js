
export class HttpError extends Error{
    constructor(statusCode, message){
        super(message)
        this.statusCode = statusCode
    }
}
export function sendJson (res, statusCode, payload){
    const body = JSON.stringify(payload)
    res.writeHead(statusCode,{
        'Content-Type': 'application/json; charset=utf-8',
        'Content-Length': Buffer.byteLength(body)
    })
    res.end(body)
}
export function sendNoContent (res){
    res.writeHead(204)
    res.end();
}

export async function parseJsonBody(req) {
    const chunks = []
    for await (const chunk of req){
        chunks.push(chunk)
    }
    if (chunks.length === 0) return {}
    try{
        return JSON.parse(Buffer.concat(chunks).toString('utf-8'))
    }catch {
        throw new HttpError(400, 'Invalid JSON body')
    }
}