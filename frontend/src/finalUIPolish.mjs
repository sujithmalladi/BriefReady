export function confirmationDetails(message) {
  const text=String(message)
  const variants=[
    [/log out/i,'Log out of BriefReady?','Log out',true],
    [/^Exit demo/i,'Exit demo workspace?','Exit demo',true],
    [/^Clear this project/i,'Clear current project?','Clear project',true],
    [/^Return to Workspace/i,'Return to workspace?','Return to workspace',true],
    [/^Start a new analysis/i,'Start a new analysis?','Start analysis',true],
    [/^Switch questions/i,'Switch clarification question?','Switch question',false],
    [/^Replace your edits/i,'Restore generated brief?','Restore brief',true],
    [/^Replace your current request/i,'Load the example?','Load example',false],
  ]
  const match=variants.find(([pattern])=>pattern.test(text))
  return {title:match?.[1]||'Confirm action',message:text,accept:match?.[2]||'Continue',danger:match?.[3]??false}
}
