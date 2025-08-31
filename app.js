import dotenv from 'dotenv'
dotenv.config()
import express from 'express'
import Groq from 'groq-sdk'
import { tavily } from '@tavily/core'
import readline from 'node:readline/promises'

const app = express();
const PORT = 5000
const GROQ_API_KEY = process.env.GROQ_API_SECRET
const TAVILY_TOLL_KEY = process.env.TAVILY_TOLL_SECRET
const groq = new Groq({ apiKey: GROQ_API_KEY })
const tvly = tavily({ apiKey: TAVILY_TOLL_KEY });


export async function getChatCompletion() {
    const rl = readline.createInterface({ input: process.stdin, output: process.stdout })
    const message = [
        {
            role: "system",
            content: `You are a smart personal assistant who answer the asked question 
                you have access to following tools
                1: webSearch({query}):{query:string} // search the latest information and realtime data on the internet
                // current date and time: ${new Date().toUTCString()}`,
        },
        // {
        //     role: "user",
        //     content: "hi"
        // }
    ]

    while (true) {
        const question = await rl.question('You : ')
        if (question === 'bye') {
            break;
        }
        message.push({
            role: 'user',
            content: question
        })
        while (true) {
            const completion = groq.chat.completions.create({
                model: "llama-3.3-70b-versatile",
                temperature: 0,
                messages: message,

                tools: [
                    {
                        type: "function",
                        function: {
                            name: "websearch",
                            description: "Search the latest information and real-time data on the internet",
                            parameters: {
                                type: "object",
                                properties: {
                                    query: {
                                        type: "string",
                                        description: "The search query to perform on the internet."
                                    }
                                },
                                required: ["query"]
                            }
                        }
                    }
                ],
                tool_choice: 'auto'


            })

            message.push((await completion).choices[0].message)

            const toolCalls = (await completion).choices[0].message.tool_calls
            //console.log(toolCalls)
            if (!toolCalls) {
                console.log(`Assistant : ${(await completion).choices[0].message.content}`)
                break
            }

            for (const tool of toolCalls) {
                const functionName = tool.function.name
                const functionParams = tool.function.arguments
                if (functionName === 'websearch') {
                    const toolResult = await webSearch(JSON.parse(functionParams))
                    //  console.log(toolResult)
                    message.push({
                        tool_call_id: tool.id,
                        role: 'tool',
                        name: functionName,
                        content: toolResult
                    })
                }

            }



        }
    }
    rl.close();

}


export async function webSearch({ query }) {
    console.log("Calling web search:", query);
    const response = await tvly.search(query);
    const finalResult = response.results.map((results) => results.content).join('\n\n')
    return finalResult;
}

app.get('/', async (req, res) => {
    try {
        const chatCompletion = await getChatCompletion();
        res.send(chatCompletion);  // send the result from Groq/Tavily
    } catch (err) {
        console.error(err);
        res.status(500).send("Error processing request");
    }
});
app.listen(PORT, () => {
    console.log(`server is running on ${PORT}`)
})