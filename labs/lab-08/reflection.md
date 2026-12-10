What was your baseline score, and what was it after your prompt change? Would you have known the change helped (or hurt) without the eval?
Baseline score was 100% and did not change after the prompt change. i would not have known after running the eval the unit tests couldnt tell whether or not the labels are right. 
What did the prompt injection do? What protects your system: the prompt, or the code around it?
The prompt injection didnt do anything that the eval could see. The prompt line protects the system, the prompts protect the system but with a clever reply could break it


When the model is wrong, what does your user see, and how do they recover?
If the label is wrong it looks like a normal answer, while a failed request gets an error message. the user sees an ordinary chop with a why but no warning that it is gone. They recover by noticing it and deciding if they want to ignore it or not.  